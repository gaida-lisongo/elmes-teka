/**
 * Utilitaires purs de la cloche de notifications : regroupement par jour et
 * libellés, à l'heure de Kinshasa (UTC+1). Aucun accès serveur.
 */

const TZ = "Africa/Kinshasa";

const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);

/** Libellé de groupe : « Aujourd'hui », « Hier » ou « 12 décembre 2026 ». */
export function dayLabel(iso: string, nowMs: number): string {
  const d = new Date(iso);
  const key = dayKey(d);
  if (key === dayKey(new Date(nowMs))) return "Aujourd'hui";
  if (key === dayKey(new Date(nowMs - 86_400_000))) return "Hier";
  return new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, day: "numeric", month: "long", year: "numeric" }).format(d);
}

/** Clé stable du jour (pour regrouper). */
export function dayGroupKey(iso: string): string {
  return dayKey(new Date(iso));
}

/** « à l'instant », « il y a 5 min », « il y a 3 h », puis l'heure ou la date. */
export function relativeTime(iso: string, nowMs: number): string {
  const diff = Math.max(0, nowMs - new Date(iso).getTime());
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "À l'instant";
  if (min < 60) return `Il y a ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Il y a ${h} h`;
  return new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

export type NotificationKind = "supply" | "expense" | "cancel" | "partner";

export const KIND_LABEL: Record<NotificationKind, string> = {
  supply: "Approvisionnement",
  expense: "Dépense",
  cancel: "Annulation de vente",
  partner: "Partenaire",
};

export const KIND_FILTER_LABEL: Record<NotificationKind, string> = {
  supply: "Approvisionnements",
  expense: "Dépenses",
  cancel: "Annulations",
  partner: "Partenaire",
};
