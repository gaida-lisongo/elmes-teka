import { TZ, eventLocationLabel } from "@/lib/events/constants";
import type { EventFormat } from "@/lib/events/enums";

/** Morceaux d'une date, à l'heure de Kinshasa, pour l'afficher en très grand. */
export function morceauxDate(iso: string) {
  const date = new Date(iso);
  const lire = (options: Intl.DateTimeFormatOptions) => date.toLocaleDateString("fr-FR", { timeZone: TZ, ...options });
  return {
    semaine: lire({ weekday: "long" }),
    jour: lire({ day: "numeric" }),
    mois: lire({ month: "long" }),
    annee: lire({ year: "numeric" }),
  };
}

export function dureeLisible(totalMinutes: number): string {
  const heures = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${heures ? `${heures} h` : ""}${minutes ? ` ${minutes} min` : ""}`.trim();
}

/** Le vrai format de l'événement : un présentiel n'est jamais présenté comme un webinaire. */
export function lieuLisible(e: { format: EventFormat; province?: string; commune?: string }): string {
  return e.format === "WEBINAIRE" ? "En ligne" : `En salle · ${eventLocationLabel(e)}`;
}

type Datee = { startsAt: string; durationMinutes: number; status: string; format: EventFormat };

/** Événements ouverts ou programmés qui ne sont pas encore finis, dans l'ordre reçu. */
export function aVenir<T extends Datee>(events: T[], maintenant: number = Date.now()): T[] {
  return events.filter(
    (e) =>
      (e.status === "OPEN" || e.status === "SCHEDULED") &&
      new Date(e.startsAt).getTime() + e.durationMinutes * 60_000 > maintenant,
  );
}

/** Prochain rendez-vous à mettre en vitrine : le prochain webinaire, sinon la prochaine date en salle. */
export function choisirProchain<T extends Datee>(events: T[], maintenant: number = Date.now()): T | null {
  const actifs = aVenir(events, maintenant);
  return actifs.find((e) => e.format === "WEBINAIRE") ?? actifs[0] ?? null;
}

/** L'heure de fin est passée, même si le statut n'a pas encore été changé dans l'administration. */
export function estPasse(e: Pick<Datee, "startsAt" | "durationMinutes">, maintenant: number = Date.now()): boolean {
  return new Date(e.startsAt).getTime() + e.durationMinutes * 60_000 <= maintenant;
}

/** Début du second ton d'un titre venu de la base : après la virgule, sinon à la moitié des mots. */
export function coupeTitre(titre: string): string | undefined {
  const virgule = titre.indexOf(", ");
  if (virgule > 0) return titre.slice(virgule + 2);
  const mots = titre.split(" ");
  const vrais = mots.filter((mot) => /[\p{L}\d]/u.test(mot)).length;
  return vrais > 2 ? mots.slice(Math.floor(vrais / 2)).join(" ") : undefined;
}

/** Garde le point d'interrogation, d'exclamation ou les deux-points sur la ligne du dernier mot. */
export const insecables = (texte: string) => texte.replace(/ ([?!:;»])/g, "\u00a0$1");
