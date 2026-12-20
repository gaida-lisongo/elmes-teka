/* Listes de valeurs du module Événements, sans dépendance serveur (importables côté client). */

export const EVENT_STATUSES = ["DRAFT", "OPEN", "SCHEDULED", "DONE", "POSTPONED", "CANCELLED"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

/** Présentiel (lieu physique) ou webinaire (en ligne). Les événements existants sont présentiels. */
export const EVENT_FORMATS = ["PRESENTIEL", "WEBINAIRE"] as const;
export type EventFormat = (typeof EVENT_FORMATS)[number];

export const EVENT_PACKS = ["STARTER", "BUSINESS", "PREMIUM"] as const;
export type EventPack = (typeof EVENT_PACKS)[number];

export const REQUEST_STATUSES = ["REQUESTED", "QUALIFIED", "INVITED", "CONFIRMED", "ATTENDED", "CUSTOMER", "DECLINED"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

/** Emplacement choisi par l'invité dans le catalogue WhatsApp (toutes les places sont gratuites). */
export const PLACES = ["GOLD", "ARGENT", "BRONZE"] as const;
export type Place = (typeof PLACES)[number];
