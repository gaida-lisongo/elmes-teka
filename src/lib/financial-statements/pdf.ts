/*
 * Mise en page PDF des états financiers (pdfmake). Fonction pure. Volontairement sans capacité
 * de remboursement, ratios, garanties ni ménage (réservés au dossier de financement).
 */
import type { Content, TableCell, TDocumentDefinitions } from "pdfmake/interfaces";

import { BUSINESS_TIMEZONE, type MoneyCurrency } from "@/lib/business/rules";
import { formatAmount } from "@/lib/utils/money";
import type { CurrencyStatement, Situation, Statements } from "./compute";
import type { StatementPeriod } from "./period";

export const STATEMENT_NOTICE = "Document établi à partir des saisies du commerçant. Non audité, non certifié.";

const CATEGORY_LABEL: Record<string, string> = {
  PURCHASE: "Achats de marchandises", RENT: "Loyer", SALARY: "Salaires", UTILITIES: "Eau, électricité et internet",
  TRANSPORT: "Transport", TAX: "Taxes", OTHER: "Autres dépenses",
};

export function statementDate(date: Date): string {
  return date.toLocaleDateString("fr-FR", { timeZone: BUSINESS_TIMEZONE, day: "2-digit", month: "2-digit", year: "numeric" });
}

const money = (value: number, currency: MoneyCurrency) => formatAmount(value, currency).replace(/[\u202f\u00a0]/g, " ");

export function buildStatementsDocument(input: {
  business: string; period: StatementPeriod; editedAt: Date; currencies: readonly MoneyCurrency[];
  statements: Statements; situation: Situation;
}): TDocumentDefinitions {
  const { period, statements, situation, currencies } = input;
  const start = statementDate(period.start);
  const end = statementDate(period.end);
  const edited = statementDate(input.editedAt);

  const section = (text: string): Content => ({ text, style: "section" });
  const note = (text: string): Content => ({ text, style: "note" });
  const row = (label: string, value: string, bold = false): TableCell[] => [{ text: label, bold }, { text: value, alignment: "right", bold }];
  const table = (title: string, body: TableCell[][]): Content => ({
    table: {
      headerRows: 1,
      widths: ["*", 160],
      body: [[{ text: title, bold: true, fillColor: "#F2F6FC" }, { text: "Montant", bold: true, fillColor: "#F2F6FC", alignment: "right" }], ...body],
    },
    layout: "lightHorizontalLines",
    margin: [0, 0, 0, 6],
  });

  const result = (c: CurrencyStatement): Content[] => {
    const m = (v: number) => money(v, c.currency);
    const body: TableCell[][] = [row(`Ventes (${c.salesCount})`, m(c.sales), true)];
    for (const cat of c.categories) body.push(row(`Dépense : ${CATEGORY_LABEL[cat.category] ?? cat.category}`, m(cat.amount)));
    body.push(row(`Total des dépenses approuvées (${c.expenseCount})`, m(c.expenses), true));
    body.push(row("Solde : ventes moins dépenses", m(c.balance), true));
    const out: Content[] = [table(`En ${c.currency}`, body)];
    if (c.estimatedResult !== null && c.cogs !== null && c.grossMargin !== null) {
      out.push(table(`Bénéfice estimé en ${c.currency}`, [
        row("Ventes", m(c.sales)),
        row("Coût d'achat des marchandises vendues", m(c.cogs)),
        row("Marge brute", m(c.grossMargin)),
        row("Dépenses hors achats de marchandises", m(c.expenses - c.purchases)),
        row("Bénéfice estimé", m(c.estimatedResult), true),
      ]));
      out.push(note("Estimation calculée avec les coûts d'achat enregistrés (fiche article, sinon dernier achat). Les achats de marchandises ne sont pas déduits une seconde fois."));
    } else if (c.salesCount > 0) {
      out.push(note(`Bénéfice non calculé : le coût d'achat des marchandises vendues n'est pas connu pour tous les articles (connu pour ${Math.floor(c.costCoverage * 100)} % des ventes). Le solde ci-dessus n'est pas le bénéfice.`));
    } else {
      out.push(note("Aucune vente comptée sur la période : aucun bénéfice calculé. Le solde ci-dessus n'est pas le bénéfice."));
    }
    if (c.pendingSalesCount || c.pendingExpensesCount) {
      out.push(note(`En attente, non comptés : ${c.pendingSalesCount} vente(s) pour ${m(c.pendingSales)} ; ${c.pendingExpensesCount} dépense(s) pour ${m(c.pendingExpenses)}.`));
    }
    return out;
  };

  const content: Content[] = [
    { text: input.business, style: "title" },
    { text: "États financiers", style: "subtitle" },
    { text: `Période : ${period.label}, du ${start} au ${end}`, style: "meta", bold: true },
    { text: `Édité le ${edited} (heure de Kinshasa)`, style: "meta" },
    { text: `Devise : ${currencies.length > 1 ? "USD et CDF, présentées séparément, sans conversion" : currencies[0]}`, style: "meta" },
  ];

  if (statements.empty) {
    content.push({ text: `Aucune vente, dépense ni mouvement d'argent compté entre le ${start} et le ${end}.`, style: "empty" });
  }

  if (statements.byCurrency.length) {
    content.push(section("1. Compte de résultat simplifié"), ...statements.byCurrency.flatMap(result));

    content.push(section("2. Entrées et sorties d'argent, apports et retraits du patron"));
    for (const c of statements.byCurrency) {
      content.push(table(`En ${c.currency}`, [
        row("Entrées enregistrées dans Liquidités", money(c.cashIn, c.currency)),
        row("Sorties enregistrées dans Liquidités", money(c.cashOut, c.currency)),
        row("Apports du patron", money(c.contributions, c.currency)),
        row("Retraits du patron", money(c.withdrawals, c.currency)),
      ]));
    }
    content.push(note("Ces mouvements ne sont pas additionnés aux ventes et aux dépenses, pour ne pas compter deux fois le même argent."));
  }

  content.push(section(`3. Situation (période arrêtée au ${end})`));
  if (situation.lines.length === 0) content.push({ text: "Aucune créance, dette, marchandise valorisée ni bien durable à présenter." });
  for (const l of situation.lines) {
    const body: TableCell[][] = [
      row(`Créances en cours à la date d'édition (nées au plus tard le ${end})`, money(l.receivables, l.currency)),
      ...(l.contentious ? [row("Créances en contentieux (à part)", money(l.contentious, l.currency))] : []),
      row(`Dettes en cours à la date d'édition (nées au plus tard le ${end})`, money(l.debts, l.currency)),
      ...(l.disputed ? [row("Dettes litigieuses (à part)", money(l.disputed, l.currency))] : []),
      row(`Stock au coût d'achat, à la date d'édition (${edited})`, money(l.stock, l.currency)),
      row(`Biens durables, valeur après usure au ${end}`, money(l.assets, l.currency)),
    ];
    content.push(table(`En ${l.currency}`, body));
  }
  if (situation.unvaluedProducts > 0) {
    content.push(note(`${situation.unvaluedProducts} article(s) en stock sans coût d'achat connu : non compté(s) dans la valeur du stock.`));
  }

  if (statements.journal.length) {
    content.push(section("Annexe : journal des ventes et des dépenses"));
    if (statements.journalTotal > statements.journal.length) {
      content.push(note(`Liste tronquée : seules les ${statements.journal.length} écritures les plus récentes sur ${statements.journalTotal} sont imprimées. Les totaux ci-dessus portent sur toutes les écritures.`));
    }
    content.push({
      table: {
        headerRows: 1,
        widths: [54, 48, 112, "*", 90],
        body: [
          ["Date", "Type", "Référence", "Libellé", "Montant"].map((text, i) => ({ text, bold: true, fillColor: "#F2F6FC", alignment: i === 4 ? "right" as const : "left" as const })),
          ...statements.journal.map((j): TableCell[] => [
            statementDate(j.date), j.type, j.reference,
            j.label.length > 60 ? `${j.label.slice(0, 57)}...` : j.label,
            { text: money(j.amount, j.currency), alignment: "right" },
          ]),
        ],
      },
      layout: "lightHorizontalLines",
      fontSize: 8,
    });
  }

  content.push({ text: STATEMENT_NOTICE, style: "notice" });

  return {
    defaultStyle: { font: "Roboto", fontSize: 10 },
    pageMargins: [40, 50, 40, 50],
    content,
    footer: (page: number, pages: number): Content => ({
      columns: [{ text: STATEMENT_NOTICE, width: "*" }, { text: `Page ${page} / ${pages}`, width: "auto" }],
      margin: [40, 18, 40, 0], fontSize: 7, color: "#6b7280",
    }),
    styles: {
      title: { fontSize: 18, bold: true, margin: [0, 0, 0, 4] },
      subtitle: { fontSize: 14, color: "#124A99", margin: [0, 0, 0, 6] },
      meta: { fontSize: 9, color: "#4b5563", margin: [0, 0, 0, 2] },
      section: { fontSize: 12, bold: true, color: "#102B50", margin: [0, 14, 0, 6] },
      note: { fontSize: 8, color: "#6b7280", italics: true, margin: [0, 0, 0, 6] },
      empty: { fontSize: 11, bold: true, margin: [0, 14, 0, 0] },
      notice: { fontSize: 9, italics: true, margin: [0, 16, 0, 0] },
    },
  };
}
