"use server";

import { requireSubscriptionFeature } from "@/lib/payments/entitlements";
import path from "node:path";
import { Types } from "mongoose";
import ExcelJS from "exceljs";

import { requireTenantSession } from "@/lib/auth/require-tenant";
import { requirePaidSubscription } from "@/lib/payments/subscription-access";
import connectToDb from "@/lib/utils/db";
import Annee from "@/lib/models/Annee";
import Commande from "@/lib/models/Commande";
import Depense from "@/lib/models/Depense";
import Creance from "@/lib/models/Creance";
import Dette from "@/lib/models/Dette";
import Store from "@/lib/models/Store";
import Product from "@/lib/models/Product";
import type { TDocumentDefinitions } from "pdfmake/interfaces";
import { Tenant } from "@/lib/models/User";
import { getCurrencyScope } from "@/lib/utils/currency-server";
import { formatAmount, isCurrency } from "@/lib/utils/money";
import { getPreferredCurrency } from "@/lib/utils/currency-server";
import { buildTenantDossier, parseRate } from "@/lib/credit/dossier";
import { buildDossierPdfContent } from "@/lib/credit/pdf";
import {
  BUSINESS_TIMEZONE,
  chargeExpenseMatch,
  revenueOrderMatch,
  roundMoney,
} from "@/lib/business/rules";

export type ActionResponse<T = undefined> =
  | { success: true; message: string; data: T }
  | { success: false; message: string; errors?: Record<string, string> };

/* ───── Utilitaires Excel ───── */

function formatDate(date: Date): string {
  // Date à l'heure de Kinshasa (le serveur tourne en UTC).
  return date.toLocaleDateString("fr-FR", {
    timeZone: BUSINESS_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/** Montant dans sa devise d'origine, jamais converti (« 2 300 USD »). */
function formatCurrency(amount: number, currency: string): string {
  return isCurrency(currency)
    ? formatAmount(amount, currency)
    : `${amount.toLocaleString("fr-FR")} ${currency}`;
}

function applyHeaderStyle(worksheet: ExcelJS.Worksheet, row: number) {
  const headerRow = worksheet.getRow(row);
  headerRow.font = { bold: true, size: 11, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF465FFF" },
  };
  headerRow.alignment = { horizontal: "center", vertical: "middle" };
  headerRow.eachCell((cell) => {
    cell.border = {
      top: { style: "thin" },
      bottom: { style: "thin" },
      left: { style: "thin" },
      right: { style: "thin" },
    };
  });
}

function applyTotalStyle(worksheet: ExcelJS.Worksheet, row: number) {
  const totalRow = worksheet.getRow(row);
  totalRow.font = { bold: true, size: 11 };
  totalRow.eachCell((cell) => {
    cell.border = {
      top: { style: "double" },
      bottom: { style: "thin" },
      left: { style: "thin" },
      right: { style: "thin" },
    };
  });
}

/* ───── Export journal d'exercice ───── */

export async function exportAnneeJournal(
  anneeId: string
): Promise<ActionResponse<{ buffer: number[]; filename: string }>> {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    await requireSubscriptionFeature(tenantId, "advancedReports");
    await connectToDb();

    if (!Types.ObjectId.isValid(anneeId)) {
      return { success: false, message: "Exercice invalide." };
    }

    const annee = await Annee.findOne({ _id: anneeId, tenantId }).lean();
    if (!annee) {
      return { success: false, message: "Exercice introuvable." };
    }

    const tenant = await Tenant.findById(tenantId)
      .select("designation")
      .lean();

    const tenantOid = new Types.ObjectId(tenantId);
    const anneeOid = new Types.ObjectId(anneeId);
    const { match: currencyFilter, currencies } = await getCurrencyScope();

    /* Données (seulement la devise choisie, ou les deux séparées) */
    const commandes = await Commande.find({
      ...currencyFilter,
      tenantId: tenantOid,
      anneeId: anneeOid,
      // Mêmes règles que l'écran (src/lib/business/rules.ts) : PENDING exclue des recettes.
      ...revenueOrderMatch(),
    })
      .populate("shopId", "designation")
      .populate("clientId", "name")
      .sort({ createdAt: -1 })
      .lean();

    const depenses = await Depense.find({ ...currencyFilter, tenantId: tenantOid, anneeId: anneeOid, ...chargeExpenseMatch() })
      .populate("shopId", "designation")
      .populate("agentId", "pseudo")
      .sort({ createdAt: -1 })
      .lean();

    const stores = await Store.find({ tenantId: tenantOid })
      .select("designation")
      .lean();

    const totals = currencies.map(currency => ({
      currency,
      recettes: roundMoney(commandes.filter(order => order.currency === currency).reduce((sum, order) => sum + order.totalAmount, 0), currency),
      // Montant du document approuvé (le statut des lignes n'est jamais mis à jour).
      depenses: roundMoney(depenses.filter(expense => expense.currency === currency).reduce((sum, expense) => sum + expense.totalAmount, 0), currency),
    }));

    const workbook = new ExcelJS.Workbook();
    const filename = `journal-exercice-${annee.slug}-elmes-teka.xlsx`;

    /* ─── Feuille 1: Synthèse ─── */
    const sheet1 = workbook.addWorksheet("Synthèse");
    sheet1.columns = [
      { header: "Rubrique", key: "rubrique", width: 30 },
      { header: "Valeur", key: "valeur", width: 40 },
    ];

    sheet1.addRow(["Designation", tenant?.designation ?? ""]);
    sheet1.addRow(["Exercice", `${formatDate(annee.debut)} - ${formatDate(annee.fin)}`]);
    sheet1.addRow(["Date de generation", formatDate(new Date())]);
    sheet1.addRow([]);
    for (const total of totals) {
      sheet1.addRow([`Recettes (${total.currency})`, formatCurrency(total.recettes, total.currency)]);
      sheet1.addRow([`Dépenses (${total.currency})`, formatCurrency(total.depenses, total.currency)]);
      sheet1.addRow([`Solde enregistré (${total.currency})`, formatCurrency(roundMoney(total.recettes - total.depenses, total.currency), total.currency)]);
    }
    sheet1.addRow([]);
    sheet1.addRow(["Nombre de transactions", commandes.length + depenses.length]);
    sheet1.addRow(["Boutiques concernees", stores.length]);
    applyHeaderStyle(sheet1, 1);

    /* ─── Feuille 2: Journal ─── */
    const sheet2 = workbook.addWorksheet("Journal");
    sheet2.columns = [
      { header: "Date", key: "date", width: 14 },
      { header: "Type", key: "type", width: 12 },
      { header: "Reference", key: "reference", width: 20 },
      { header: "Boutique", key: "boutique", width: 20 },
      { header: "Agent", key: "agent", width: 20 },
      { header: "Libelle", key: "libelle", width: 30 },
      { header: "Montant", key: "montant", width: 16 },
      { header: "Devise", key: "devise", width: 8 },
      { header: "Statut", key: "statut", width: 14 },
    ];
    applyHeaderStyle(sheet2, 1);

    commandes.forEach(c => {
      sheet2.addRow({ date: formatDate(c.createdAt), type: "RECETTE", reference: c.reference,
        boutique: (c.shopId as unknown as { designation?: string })?.designation ?? "", agent: "",
        libelle: `Commande ${c.reference}`, montant: c.totalAmount, devise: c.currency, statut: c.status });
    });

    depenses.forEach((d) => {
      const items = d.depenses || [];
      items.forEach((item) => {
        sheet2.addRow({
          date: formatDate(d.createdAt),
          type: "DEPENSE",
          reference: d.reference,
          boutique: (d.shopId as unknown as { designation?: string })?.designation ?? "",
          agent: (d.agentId as unknown as { pseudo?: string })?.pseudo ?? "",
          libelle: item.libelle,
          montant: item.amount,
          devise: d.currency,
          statut: d.status,
        });
      });
    });

    sheet2.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: 9 },
    };

    /* ─── Feuille 3: Recettes ─── */
    const sheet3 = workbook.addWorksheet("Recettes");
    sheet3.columns = [
      { header: "Date", key: "date", width: 14 },
      { header: "Reference", key: "reference", width: 20 },
      { header: "Boutique", key: "boutique", width: 20 },
      { header: "Client", key: "client", width: 20 },
      { header: "Quantite", key: "qte", width: 10 },
      { header: "Devise", key: "devise", width: 8 },
      { header: "Statut", key: "statut", width: 14 },
    ];
    applyHeaderStyle(sheet3, 1);

    commandes.forEach((c) => {
      const items = c.commandes || [];
      items.forEach((item) => {
        sheet3.addRow({
          date: formatDate(c.createdAt),
          reference: c.reference,
          boutique: (c.shopId as unknown as { designation?: string })?.designation ?? "",
          client: (c.clientId as unknown as { name?: string })?.name ?? "",
          qte: item.qte,
          devise: c.currency,
          statut: c.status,
        });
      });
    });

    /* ─── Feuille 4: Depenses ─── */
    const sheet4 = workbook.addWorksheet("Depenses");
    sheet4.columns = [
      { header: "Date", key: "date", width: 14 },
      { header: "Reference", key: "reference", width: 20 },
      { header: "Boutique", key: "boutique", width: 20 },
      { header: "Agent", key: "agent", width: 20 },
      { header: "Libelle", key: "libelle", width: 30 },
      { header: "Montant", key: "montant", width: 16 },
      { header: "Devise", key: "devise", width: 8 },
      { header: "Statut", key: "statut", width: 14 },
      { header: "Observation", key: "observation", width: 30 },
    ];
    applyHeaderStyle(sheet4, 1);

    depenses.forEach((d) => {
      const items = d.depenses || [];
      items.forEach((item) => {
        sheet4.addRow({
          date: formatDate(d.createdAt),
          reference: d.reference,
          boutique: (d.shopId as unknown as { designation?: string })?.designation ?? "",
          agent: (d.agentId as unknown as { pseudo?: string })?.pseudo ?? "",
          libelle: item.libelle,
          montant: item.amount,
          devise: d.currency,
          statut: d.status,
          observation: item.observation ?? "",
        });
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();

    return {
      success: true,
      message: "Journal genere.",
      data: { buffer: Array.from(new Uint8Array(buffer)), filename },
    };
  } catch (error: unknown) {
    return { success: false, message: (error instanceof Error ? error.message : "Erreur export.") };
  }
}

/* ───── Export ventes d'un produit ───── */

export async function exportProductSales(
  productId: string
): Promise<ActionResponse<{ buffer: number[]; filename: string }>> {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    await requireSubscriptionFeature(tenantId, "advancedReports");
    await connectToDb();

    if (!Types.ObjectId.isValid(productId)) {
      return { success: false, message: "Produit invalide." };
    }

    const product = await Product.findOne({ _id: productId, tenantId }).lean();
    if (!product) {
      return { success: false, message: "Produit introuvable." };
    }

    const productOid = new Types.ObjectId(productId);
    const { match: productCurrencyFilter } = await getCurrencyScope();

    /* Récupérer les commandes contenant ce produit */
    const commandes = await Commande.aggregate([
      // Pré-filtre tenant + produit avant le $unwind (sinon toute la collection est parcourue).
      { $match: { tenantId: new Types.ObjectId(tenantId), "commandes.product": productOid } },
      { $unwind: "$commandes" },
      { $match: { tenantId: new Types.ObjectId(tenantId), "commandes.product": productOid, ...productCurrencyFilter, ...revenueOrderMatch() } },
      {
        $lookup: {
          from: "stores",
          localField: "shopId",
          foreignField: "_id",
          as: "_store",
        },
      },
      { $unwind: { path: "$_store", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "customers",
          localField: "clientId",
          foreignField: "_id",
          as: "_client",
        },
      },
      { $unwind: { path: "$_client", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "annees",
          localField: "anneeId",
          foreignField: "_id",
          as: "_annee",
        },
      },
      { $unwind: { path: "$_annee", preserveNullAndEmptyArrays: true } },
      { $sort: { createdAt: -1 } },
    ]);

    const totalQte = commandes.reduce((sum, c) => sum + (c.commandes?.qte ?? 0), 0);
    const totalCommandes = commandes.length;
    const storesSet = new Set(commandes.map((c) => c._store?.designation).filter(Boolean));

    const workbook = new ExcelJS.Workbook();
    const filename = `ventes-${product.code}-elmes-teka.xlsx`;

    /* Feuille Synthèse */
    const sheet1 = workbook.addWorksheet("Synthese");
    sheet1.columns = [
      { header: "Rubrique", key: "rubrique", width: 30 },
      { header: "Valeur", key: "valeur", width: 30 },
    ];

    sheet1.addRow(["Produit", product.designation]);
    sheet1.addRow(["Code", product.code]);
    sheet1.addRow(["Date de generation", formatDate(new Date())]);
    sheet1.addRow([]);
    sheet1.addRow(["Quantite totale vendue", totalQte]);
    sheet1.addRow(["Nombre de commandes", totalCommandes]);
    sheet1.addRow(["Boutiques concernees", storesSet.size]);
    applyHeaderStyle(sheet1, 1);

    /* Feuille Ventes */
    const sheet2 = workbook.addWorksheet("Ventes");
    sheet2.columns = [
      { header: "Date", key: "date", width: 14 },
      { header: "Reference commande", key: "reference", width: 20 },
      { header: "Exercice", key: "exercice", width: 14 },
      { header: "Boutique", key: "boutique", width: 20 },
      { header: "Client", key: "client", width: 20 },
      { header: "Quantite", key: "qte", width: 10 },
      { header: "Devise", key: "devise", width: 8 },
      { header: "Statut", key: "statut", width: 14 },
    ];
    applyHeaderStyle(sheet2, 1);

    commandes.forEach((c) => {
      sheet2.addRow({
        date: formatDate(new Date(c.createdAt)),
        reference: c.reference,
        exercice: c._annee?.slug ?? "",
        boutique: c._store?.designation ?? "",
        client: c._client?.name ?? "",
        qte: c.commandes?.qte ?? 0,
        devise: c.currency,
        statut: c.status,
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();

    return {
      success: true,
      message: "Export genere.",
      data: { buffer: Array.from(new Uint8Array(buffer)), filename },
    };
  } catch (error: unknown) {
    return { success: false, message: (error instanceof Error ? error.message : "Erreur export.") };
  }
}

/* ───── Export dossier financement PDF ───── */

export async function exportDossierFinancement(
  anneeId: string,
  options?: { usdCdfRate?: number; currency?: string }
): Promise<ActionResponse<{ buffer: number[]; filename: string }>> {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    await requireSubscriptionFeature(tenantId, "advancedReports");
    await connectToDb();

    if (!Types.ObjectId.isValid(anneeId)) {
      return { success: false, message: "Exercice invalide." };
    }

    const tenantOid = new Types.ObjectId(tenantId);
    const anneeOid = new Types.ObjectId(anneeId);

    const annee = await Annee.findOne({ _id: anneeOid, tenantId }).lean();
    if (!annee) return { success: false, message: "Exercice introuvable." };

    const tenant = await Tenant.findById(tenantOid).select("designation logo").lean();
    const { match: dossierFilter, currencies: dossierCurrencies } = await getCurrencyScope();

    /* Dossier structuré comme celui d'une IMF : mêmes calculs que la page /financement. */
    const analysisCurrency =
      options?.currency === "CDF" || options?.currency === "USD"
        ? options.currency
        : (await getPreferredCurrency()) === "CDF" ? "CDF" : "USD";
    const { dossier } = await buildTenantDossier(tenantId, { currency: analysisCurrency, usdCdfRate: parseRate(options?.usdCdfRate) });

    const [commandesByMonth, depensesByMonth, top10Commandes, creancesTotal, dettesTotal] =
      await Promise.all([
        Commande.aggregate([
          { $match: { tenantId: tenantOid, anneeId: anneeOid, ...dossierFilter, ...revenueOrderMatch() } },
          { $group: { _id: { month: { $month: { date: "$createdAt", timezone: BUSINESS_TIMEZONE } }, currency: "$currency" }, total: { $sum: "$totalAmount" }, count: { $sum: 1 } } },
          { $sort: { "_id.month": 1 } },
        ]),
        Depense.aggregate([
          { $match: { tenantId: tenantOid, anneeId: anneeOid, ...dossierFilter, ...chargeExpenseMatch() } },
          { $group: { _id: { month: { $month: { date: "$createdAt", timezone: BUSINESS_TIMEZONE } }, currency: "$currency" }, total: { $sum: "$totalAmount" }, count: { $sum: 1 } } },
          { $sort: { "_id.month": 1 } },
        ]),
        Commande.find({ tenantId: tenantOid, anneeId: anneeOid, ...dossierFilter, ...revenueOrderMatch() })
          .sort({ createdAt: -1 })
          .limit(10)
          .select("reference totalAmount currency createdAt")
          .lean(),
        Creance.aggregate([
          { $match: { tenantId: tenantOid, anneeId: anneeOid, ...dossierFilter, status: "EN_COURS" } },
          { $group: { _id: "$currency", total: { $sum: "$montant" }, count: { $sum: 1 } } },
        ]),
        Dette.aggregate([
          { $match: { tenantId: tenantOid, anneeId: anneeOid, ...dossierFilter, status: "EN_COURS" } },
          { $group: { _id: "$currency", total: { $sum: "$montant" }, count: { $sum: 1 } } },
        ]),
      ]);

    const monthNames = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Aoû", "Sep", "Oct", "Nov", "Déc"];

    const months = dossierCurrencies.flatMap(currency => Array.from({ length: 12 }, (_, i) => {
      const m = i + 1;
      const ca = commandesByMonth.find((r) => r._id.month === m && r._id.currency === currency)?.total ?? 0;
      const dep = depensesByMonth.find((r) => r._id.month === m && r._id.currency === currency)?.total ?? 0;
      return { label: `${monthNames[i]} (${currency})`, ca: roundMoney(ca, currency), dep: roundMoney(dep, currency), result: roundMoney(ca - dep, currency), currency };
    }));

    const totals = dossierCurrencies.map(currency => {
      const rows = months.filter(month => month.currency === currency);
      const ca = rows.reduce((sum, month) => sum + month.ca, 0);
      const dep = rows.reduce((sum, month) => sum + month.dep, 0);
      return { currency, ca: roundMoney(ca, currency), dep: roundMoney(dep, currency), result: roundMoney(ca - dep, currency) };
    });

    const pdfmake = (await import("pdfmake")).default;
    // Roboto (fournie avec pdfmake, aucune dépendance en plus) : police Unicode, accents et symboles corrects à l'extraction.
    const fontDir = path.join(process.cwd(), "node_modules", "pdfmake", "fonts", "Roboto");
    const fontFiles = {
      normal: path.join(fontDir, "Roboto-Regular.ttf"),
      bold: path.join(fontDir, "Roboto-Medium.ttf"),
      italics: path.join(fontDir, "Roboto-Italic.ttf"),
      bolditalics: path.join(fontDir, "Roboto-MediumItalic.ttf"),
    };
    pdfmake.addFonts({ Roboto: fontFiles });
    pdfmake.setUrlAccessPolicy(() => false);
    const allowedFonts = Object.values(fontFiles).map((f) => path.normalize(f));
    pdfmake.setLocalAccessPolicy((p: string) => allowedFonts.includes(path.normalize(p)));

    const docDefinition: TDocumentDefinitions = {
      defaultStyle: { font: "Roboto", fontSize: 10 },
      pageMargins: [40, 60, 40, 60],
      content: [
        { text: tenant?.designation ?? "ELMES-TEKA", style: "title" },
        { text: "Dossier de Financement", style: "subtitle" },
        { text: `Exercice : ${formatDate(annee.debut)} — ${formatDate(annee.fin)}`, style: "meta" },
        { text: `Généré le ${formatDate(new Date())}`, style: "meta" },
        ...buildDossierPdfContent(dossier),
        { text: "", pageBreak: "after" },
        { text: "Annexe : opérations de l'exercice", style: "subtitle" },
        { text: "A. Opérations mensuelles par devise (sans conversion)", style: "sectionTitle" },
        {
          table: {
            headerRows: 1,
            widths: ["*", "*", "*", "*"],
            body: [
              [
                { text: "Mois", bold: true },
                { text: "Recettes", bold: true },
                { text: "Dépenses", bold: true },
                { text: "Solde des opérations", bold: true },
              ],
              ...months.map((m) => [
                m.label,
                formatCurrency(m.ca, m.currency),
                formatCurrency(m.dep, m.currency),
                { text: formatCurrency(m.result, m.currency), color: m.result < 0 ? "#dc2626" : "#16a34a" },
              ]),
              ...totals.map(total => [
                { text: `TOTAL (${total.currency})`, bold: true },
                { text: formatCurrency(total.ca, total.currency), bold: true },
                { text: formatCurrency(total.dep, total.currency), bold: true },
                { text: formatCurrency(total.result, total.currency), bold: true },
              ]),
            ],
          },
          layout: "lightHorizontalLines",
        },
        { text: " " },
        { text: "B. Dix dernières ventes de l’exercice", style: "sectionTitle" },
        {
          table: {
            headerRows: 1,
            widths: ["*", 120, 60, 100],
            body: [
              [
                { text: "Référence", bold: true },
                { text: "Date", bold: true },
                { text: "Devise", bold: true },
                { text: "Montant", bold: true },
              ],
              ...top10Commandes.map((c) => [
                c.reference,
                formatDate(c.createdAt),
                c.currency,
                formatCurrency(c.totalAmount, c.currency),
              ]),
            ],
          },
          layout: "lightHorizontalLines",
        },
        { text: " " },
        { text: "C. Créances et dettes en cours", style: "sectionTitle" },
        {
          ul: [
            ...creancesTotal.map((r: { _id: string; total: number; count: number }) => `Créances (${r._id}) : ${formatCurrency(r.total, r._id)} — ${r.count} dossier(s)`),
            ...(creancesTotal.length === 0 ? ["Aucune créance en cours"] : []),
            ...dettesTotal.map((r: { _id: string; total: number; count: number }) => `Dettes (${r._id}) : ${formatCurrency(r.total, r._id)} — ${r.count} dossier(s)`),
            ...(dettesTotal.length === 0 ? ["Aucune dette en cours"] : []),
          ],
        },
        { text: " " },
        { text: "Récapitulatif des opérations enregistrées. Dans cette annexe, le solde présenté n’est ni un bénéfice net, ni une capacité de remboursement : la capacité est calculée dans le dossier ci-dessus. Estimation indicative : la décision de crédit appartient à l’institution financière.", style: "footer" },
      ],
      styles: {
        title: { fontSize: 18, bold: true, margin: [0, 0, 0, 4] },
        subtitle: { fontSize: 14, color: "#465FFF", margin: [0, 0, 0, 6] },
        meta: { fontSize: 9, color: "#6b7280", margin: [0, 0, 0, 2] },
        sectionTitle: { fontSize: 12, bold: true, margin: [0, 10, 0, 6], color: "#374151" },
        footer: { fontSize: 8, color: "#9ca3af", italics: true },
        note: { fontSize: 8, color: "#6b7280", italics: true, margin: [0, 2, 0, 4] },
      },
    };

    // Espaces fines (U+202F) et insécables (U+00A0) d'Intl : remplacées par une espace normale dans tout le texte du PDF.
    const cleanSpaces = (node: unknown): unknown => {
      if (typeof node === "string") return node.replace(/[\u202f\u00a0]/g, " ");
      if (Array.isArray(node)) return node.map(cleanSpaces);
      if (node && typeof node === "object") return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, cleanSpaces(v)]));
      return node;
    };
    const buffer = await pdfmake.createPdf(cleanSpaces(docDefinition) as TDocumentDefinitions).getBuffer();
    const filename = `dossier-financement-${annee.slug}-elmes-teka.pdf`;

    return {
      success: true,
      message: "Dossier PDF généré.",
      data: { buffer: Array.from(new Uint8Array(buffer)), filename },
    };
  } catch (error: unknown) {
    return { success: false, message: (error instanceof Error ? error.message : "Erreur génération PDF.") };
  }
}