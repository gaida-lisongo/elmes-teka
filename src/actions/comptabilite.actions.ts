"use server";

import { Types } from "mongoose";

import { requireTenantSession } from "@/lib/auth/require-tenant";
import { requirePaidSubscription } from "@/lib/payments/subscription-access";
import { getCurrencyScope } from "@/lib/utils/currency-server";
import connectToDb from "@/lib/utils/db";
import Commande from "@/lib/models/Commande";
import Depense from "@/lib/models/Depense";
import Liquidite from "@/lib/models/Liquidite";
import Creance from "@/lib/models/Creance";
import Fonds from "@/lib/models/Fonds";
import Dette from "@/lib/models/Dette";
import { getClosureBlockers } from "@/lib/business/closure";
import {
  chargeExpenseMatch,
  pendingExpenseMatch,
  pendingOrderMatch,
  revenueOrderMatch,
  roundMoney,
  VALID_CASH_STATUS,
} from "@/lib/business/rules";

export type ActionResponse<T = undefined> =
  | { success: true; message: string; data: T }
  | { success: false; message: string };

/* ───── Journal unifié ───── */

export type JournalOperationType =
  | "COMMANDE"
  | "DEPENSE"
  | "LIQUIDITE"
  | "CREANCE"
  | "FONDS"
  | "DETTE";

export interface JournalEntry {
  type: JournalOperationType;
  date: string;
  libelle: string;
  montant: number;
  currency: string;
  reference: string;
  shopId: string;
  /**
   * Sens de l'opération pour la trésorerie de l'entreprise : ENTREE (vente, entrée de caisse,
   * apport) ou SORTIE (dépense, sortie de caisse, retrait). Créances et dettes : ENGAGEMENT
   * (aucun mouvement d'argent). Le montant reste toujours positif.
   */
  sens: "ENTREE" | "SORTIE" | "ENGAGEMENT";
}

export async function getJournalOperations(
  anneeId: string
): Promise<ActionResponse<JournalEntry[]>> {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    await connectToDb();

    if (!Types.ObjectId.isValid(anneeId)) {
      return { success: false, message: "Exercice invalide." };
    }

    const tenantOid = new Types.ObjectId(tenantId);
    const anneeOid = new Types.ObjectId(anneeId);
    const { match: currencyFilter } = await getCurrencyScope();

    const [commandes, depenses, liquidites, creances, fonds, dettes] =
      await Promise.all([
        Commande.find({
          tenantId: tenantOid,
          ...currencyFilter,
          anneeId: anneeOid,
          // Recette = CONFIRMED/PAID/DELIVERED (src/lib/business/rules.ts) ; PENDING exclue.
          ...revenueOrderMatch(),
        })
          .select("totalAmount currency reference shopId createdAt")
          .lean(),

        Depense.find({
          tenantId: tenantOid,
          ...currencyFilter,
          anneeId: anneeOid,
          // Charge = dépense APPROVED (statut du document) ; PENDING exclue.
          ...chargeExpenseMatch(),
        })
          .select("totalAmount currency reference shopId createdAt")
          .lean(),

        Liquidite.find({
          tenantId: tenantOid,
          ...currencyFilter,
          anneeId: anneeOid,
          status: VALID_CASH_STATUS,
        })
          .select("montant currency libelle reference shopId dateOperation type")
          .lean(),

        Creance.find({
          tenantId: tenantOid,
          ...currencyFilter,
          anneeId: anneeOid,
        })
          .select("montant currency reference shopId dateCreation")
          .lean(),

        Fonds.find({
          tenantId: tenantOid,
          ...currencyFilter,
          anneeId: anneeOid,
          status: VALID_CASH_STATUS,
        })
          .select("montant currency libelle reference shopId dateOperation type")
          .lean(),

        Dette.find({
          tenantId: tenantOid,
          ...currencyFilter,
          anneeId: anneeOid,
        })
          .select("montant currency designation reference shopId dateCreation")
          .lean(),
      ]);

    const entries: JournalEntry[] = [
      ...commandes.map((c) => ({
        type: "COMMANDE" as const,
        date: c.createdAt.toISOString(),
        libelle: `Vente ${c.reference}`,
        montant: c.totalAmount,
        currency: c.currency,
        reference: c.reference,
        shopId: c.shopId.toString(),
        sens: "ENTREE" as const,
      })),
      ...depenses.map((d) => ({
        type: "DEPENSE" as const,
        date: d.createdAt.toISOString(),
        libelle: `Dépense ${d.reference}`,
        montant: d.totalAmount,
        currency: d.currency,
        reference: d.reference,
        shopId: d.shopId.toString(),
        sens: "SORTIE" as const,
      })),
      ...liquidites.map((l) => ({
        type: "LIQUIDITE" as const,
        date: l.dateOperation.toISOString(),
        libelle: l.libelle,
        montant: l.montant,
        currency: l.currency,
        reference: l.reference,
        shopId: l.shopId.toString(),
        sens: l.type === "SORTIE" ? ("SORTIE" as const) : ("ENTREE" as const),
      })),
      ...creances.map((c) => ({
        type: "CREANCE" as const,
        date: c.dateCreation.toISOString(),
        libelle: `Créance ${c.reference}`,
        montant: c.montant,
        currency: c.currency,
        reference: c.reference,
        shopId: c.shopId.toString(),
        sens: "ENGAGEMENT" as const,
      })),
      ...fonds.map((f) => ({
        type: "FONDS" as const,
        date: f.dateOperation.toISOString(),
        libelle: f.libelle,
        montant: f.montant,
        currency: f.currency,
        reference: f.reference,
        shopId: f.shopId.toString(),
        sens: f.type === "RETRAIT" ? ("SORTIE" as const) : ("ENTREE" as const),
      })),
      ...dettes.map((d) => ({
        type: "DETTE" as const,
        date: d.dateCreation.toISOString(),
        libelle: d.designation,
        montant: d.montant,
        currency: d.currency,
        reference: d.reference,
        shopId: d.shopId.toString(),
        sens: "ENGAGEMENT" as const,
      })),
    ];

    /* Tri chronologique */
    entries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return {
      success: true,
      message: "Journal chargé.",
      data: entries,
    };
  } catch (error: any) {
    return { success: false, message: error.message || "Erreur de chargement du journal." };
  }
}

/* ───── Données de clôture ───── */

export interface ClosureStats {
  commandesEnAttente: number;
  depensesNonValidees: number;
  creancesEnCours: number;
  dettesEnCours: number;
  /** Montants restant à régler, un total par devise (jamais mélangées). */
  creancesParDevise: { amount: number; currency: string }[];
  dettesParDevise: { amount: number; currency: string }[];
  /** Ventes EN ATTENTE et dépenses EN ATTENTE : montants affichés à part (jamais en recette/charge). */
  ventesEnAttenteParDevise: { amount: number; currency: string }[];
  depensesEnAttenteParDevise: { amount: number; currency: string }[];
}

export async function getClosureData(
  anneeId: string
): Promise<ActionResponse<ClosureStats>> {
  try {
    const { tenantId } = await requireTenantSession();
    await requirePaidSubscription(tenantId);
    await connectToDb();

    if (!Types.ObjectId.isValid(anneeId)) {
      return { success: false, message: "Exercice invalide." };
    }

    const tenantOid = new Types.ObjectId(tenantId);
    const anneeOid = new Types.ObjectId(anneeId);
    const { match: currencyFilter } = await getCurrencyScope();

    const [
      blockers,
      creancesParDevise,
      dettesParDevise,
      ventesEnAttenteParDevise,
      depensesEnAttenteParDevise,
    ] = await Promise.all([
      // Compteurs BLOQUANTS : toutes devises (la monnaie de travail ne doit masquer aucun poste).
      getClosureBlockers(tenantId, anneeId),
      // Montants affichés : filtrés par la monnaie de travail, un total par devise.
      Creance.aggregate([
        { $match: { tenantId: tenantOid, anneeId: anneeOid, status: "EN_COURS", ...currencyFilter } },
        { $group: { _id: "$currency", amount: { $sum: "$montant" } } },
      ]),
      Dette.aggregate([
        { $match: { tenantId: tenantOid, anneeId: anneeOid, status: "EN_COURS", ...currencyFilter } },
        { $group: { _id: "$currency", amount: { $sum: "$montant" } } },
      ]),
      Commande.aggregate([
        { $match: { tenantId: tenantOid, anneeId: anneeOid, ...pendingOrderMatch(), ...currencyFilter } },
        { $group: { _id: "$currency", amount: { $sum: "$totalAmount" } } },
      ]),
      Depense.aggregate([
        { $match: { tenantId: tenantOid, anneeId: anneeOid, ...pendingExpenseMatch(), ...currencyFilter } },
        { $group: { _id: "$currency", amount: { $sum: "$totalAmount" } } },
      ]),
    ]);
    const lines = (rows: Array<{ _id: string; amount: number }>) =>
      rows
        .filter((r) => r._id === "USD" || r._id === "CDF")
        .map((r) => ({ amount: roundMoney(r.amount, r._id), currency: r._id }));

    return {
      success: true,
      message: "Données de clôture chargées.",
      data: {
        ...blockers,
        creancesParDevise: lines(creancesParDevise),
        dettesParDevise: lines(dettesParDevise),
        ventesEnAttenteParDevise: lines(ventesEnAttenteParDevise),
        depensesEnAttenteParDevise: lines(depensesEnAttenteParDevise),
      },
    };
  } catch (error: any) {
    return { success: false, message: error.message || "Erreur de chargement des données de clôture." };
  }
}
