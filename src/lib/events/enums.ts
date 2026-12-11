/* Listes de valeurs du module Événements, sans dépendance serveur (importables côté client). */

export const EVENT_STATUSES = ["DRAFT", "OPEN", "SCHEDULED", "DONE", "POSTPONED", "CANCELLED"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const EVENT_PACKS = ["STARTER", "BUSINESS", "PREMIUM"] as const;
export type EventPack = (typeof EVENT_PACKS)[number];

export const REQUEST_STATUSES = ["REQUESTED", "QUALIFIED", "INVITED", "CONFIRMED", "ATTENDED", "CUSTOMER", "DECLINED"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
