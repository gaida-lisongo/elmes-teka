import { Types } from "mongoose";

import Commande from "@/lib/models/Commande";
import Creance from "@/lib/models/Creance";
import Depense from "@/lib/models/Depense";
import Dette from "@/lib/models/Dette";
import {
  OPEN_PAYABLE_STATUSES,
  OPEN_RECEIVABLE_STATUSES,
  pendingExpenseMatch,
  pendingOrderMatch,
} from "@/lib/business/rules";

/**
 * Ce qui empêche de clôturer un exercice, TOUTES DEVISES CONFONDUES (la monnaie de travail
 * choisie à l'écran ne doit jamais masquer un poste en CDF ou en USD) :
 * ventes en attente, dépenses en attente, créances et dettes encore EN_COURS.
 * Les identifiants viennent de la session (tenantId) et d'un exercice de ce tenant.
 */
export interface ClosureBlockers {
  commandesEnAttente: number;
  depensesNonValidees: number;
  creancesEnCours: number;
  dettesEnCours: number;
}

export async function getClosureBlockers(tenantId: string, anneeId: string): Promise<ClosureBlockers> {
  const base = { tenantId: new Types.ObjectId(tenantId), anneeId: new Types.ObjectId(anneeId) };
  const [commandesEnAttente, depensesNonValidees, creancesEnCours, dettesEnCours] = await Promise.all([
    Commande.countDocuments({ ...base, ...pendingOrderMatch() }),
    Depense.countDocuments({ ...base, ...pendingExpenseMatch() }),
    Creance.countDocuments({ ...base, status: { $in: OPEN_RECEIVABLE_STATUSES as Array<"EN_COURS"> } }),
    Dette.countDocuments({ ...base, status: { $in: OPEN_PAYABLE_STATUSES as Array<"EN_COURS"> } }),
  ]);
  return { commandesEnAttente, depensesNonValidees, creancesEnCours, dettesEnCours };
}

/** Message de refus de clôture, ou null si rien ne bloque. */
export function closureRefusal(b: ClosureBlockers): string | null {
  const parts: string[] = [];
  const n = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;
  if (b.commandesEnAttente > 0) parts.push(n(b.commandesEnAttente, "vente en attente", "ventes en attente"));
  if (b.depensesNonValidees > 0) parts.push(n(b.depensesNonValidees, "dépense en attente de validation", "dépenses en attente de validation"));
  if (b.creancesEnCours > 0) parts.push(n(b.creancesEnCours, "créance en cours", "créances en cours"));
  if (b.dettesEnCours > 0) parts.push(n(b.dettesEnCours, "dette en cours", "dettes en cours"));
  return parts.length ? `Clôture impossible : ${parts.join(", ")}. Réglez-les avant de clôturer l’exercice.` : null;
}
