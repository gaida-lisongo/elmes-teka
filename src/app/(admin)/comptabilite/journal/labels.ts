/* Libellés du journal : module neutre (importable côté serveur comme côté client). */

export type OperationType = "COMMANDE" | "DEPENSE" | "LIQUIDITE" | "CREANCE" | "DETTE" | "FONDS";
export type Direction = "IN" | "OUT" | "NONE";

export const TYPE_LABEL: Record<OperationType, string> = {
  COMMANDE: "Vente",
  DEPENSE: "Dépense",
  LIQUIDITE: "Liquidité",
  CREANCE: "Créance",
  DETTE: "Dette",
  FONDS: "Fonds",
};

export const TYPE_PLURAL: Record<OperationType, string> = {
  COMMANDE: "Ventes",
  DEPENSE: "Dépenses",
  LIQUIDITE: "Liquidités",
  CREANCE: "Créances",
  DETTE: "Dettes",
  FONDS: "Fonds",
};

export const OPERATION_TYPES = Object.keys(TYPE_LABEL) as OperationType[];

export function isOperationType(v: unknown): v is OperationType {
  return typeof v === "string" && (OPERATION_TYPES as string[]).includes(v);
}

export const DIRECTION_LABEL: Record<Direction, string> = {
  IN: "Entrée",
  OUT: "Sortie",
  NONE: "À régler",
};

/** Statut lisible du document d'origine, et ton de la pastille. */
export function statusLabel(status?: string): { label: string; tone: "success" | "warning" | "error" | "neutral" | "info" } | null {
  switch (status) {
    case "PENDING":
      return { label: "En attente", tone: "warning" };
    case "CONFIRMED":
      return { label: "Confirmée", tone: "success" };
    case "PAID":
      return { label: "Payée", tone: "success" };
    case "DELIVERED":
      return { label: "Livrée", tone: "success" };
    case "APPROVED":
      return { label: "Approuvée", tone: "success" };
    case "VALIDE":
      return { label: "Validée", tone: "success" };
    case "EN_COURS":
      return { label: "En cours", tone: "warning" };
    case "RECOUVREE":
      return { label: "Recouvrée", tone: "success" };
    case "REMBOURSEE":
      return { label: "Remboursée", tone: "success" };
    case "CONTENTIEUX":
      return { label: "Contentieux", tone: "error" };
    case "LITIGIEUSE":
      return { label: "Litigieuse", tone: "error" };
    default:
      return null;
  }
}

/** Module où l'écriture se gère (espace tenant), ou null. */
export function moduleHref(type: OperationType, slug: string | null): string | null {
  if (!slug) return null;
  switch (type) {
    case "LIQUIDITE":
      return `/liquidites/${slug}`;
    case "CREANCE":
      return `/creances/${slug}`;
    case "DETTE":
      return `/dettes/${slug}`;
    case "FONDS":
      return `/fonds?exercice=${slug}`;
    default:
      return null;
  }
}

/** « Depense DEP-1 » / « Creance CRE-1 » renvoyés par l'action : accents rétablis à l'affichage. */
export function prettyLibelle(libelle: string): string {
  return libelle.replace(/^Depense /, "Dépense ").replace(/^Creance /, "Créance ");
}
