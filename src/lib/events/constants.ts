import type { EventFormat, EventPack, EventStatus, Place, RequestStatus } from "@/lib/events/enums";
import { findProvince } from "@/lib/geo/rdc";

/* Constantes partagées serveur / client du module Événements (aucun secret ici). */

/** Communes de Kinshasa (conservé pour compatibilité ; la liste complète est dans @/lib/geo/rdc). */
export const KINSHASA_COMMUNES: readonly string[] = findProvince("Kinshasa")?.villes ?? [];

export const EVENT_FORMAT_LABELS: Record<EventFormat, string> = {
  PRESENTIEL: "Présentiel",
  WEBINAIRE: "Webinaire",
};

/** Lieu lisible d'un événement : « Gombe, Kinshasa », « Territoire de Masisi, Nord-Kivu » ou « En ligne ». */
export function eventLocationLabel(e: { format?: EventFormat | null; province?: string | null; commune?: string | null }): string {
  if (e.format === "WEBINAIRE") return "En ligne (webinaire)";
  const province = e.province || "Kinshasa";
  return e.commune && e.commune !== province ? `${e.commune}, ${province}` : province;
}

export const SELLER_RANGES = ["Je vends seul", "1 à 2 vendeurs", "3 à 5 vendeurs", "Plus de 5 vendeurs"] as const;
export const STORE_RANGES = ["1 boutique", "2 boutiques", "3 boutiques ou plus"] as const;

export const PACK_LABELS: Record<EventPack, string> = {
  STARTER: "Starter",
  BUSINESS: "Business",
  PREMIUM: "Premium",
};

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  DRAFT: "Brouillon",
  OPEN: "Inscriptions ouvertes",
  SCHEDULED: "Programmé",
  DONE: "Terminé",
  POSTPONED: "Reporté",
  CANCELLED: "Annulé",
};

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  REQUESTED: "Demande",
  QUALIFIED: "Qualifiée",
  INVITED: "Invitée",
  CONFIRMED: "Confirmée",
  ATTENDED: "Présente",
  CUSTOMER: "Cliente",
  DECLINED: "Refusée",
};

export const PLACE_LABELS: Record<Place, string> = {
  GOLD: "Gold (devant)",
  ARGENT: "Argent (milieu)",
  BRONZE: "Bronze (fond)",
};

export const PLACE_DESCRIPTIONS: Record<Place, string> = {
  GOLD: "Premiers rangs, au plus près de la démonstration.",
  ARGENT: "Rangs du milieu, vue sur toute la scène.",
  BRONZE: "Derniers rangs, entrée et sortie faciles.",
};

export const TZ = "Africa/Kinshasa";

export function formatEventDate(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export function formatEventTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("fr-FR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
}

/** Lien WhatsApp « click-to-chat » (sans API) : ouvre une discussion avec un message pré-rempli. */
export function whatsappLink(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/** Numéro WhatsApp ELMES affiché publiquement (non secret). */
export function elmesWhatsapp(): string | null {
  const value = (process.env.NEXT_PUBLIC_ELMES_WHATSAPP ?? "").replace(/\D/g, "");
  return value.length >= 9 ? value : null;
}
