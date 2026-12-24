import { model, models, Schema, type Model, type Types } from "mongoose";

/* Événement public (TEKA-Talk) : publié sur le site comme un article. */

import { EVENT_FORMATS, EVENT_PACKS, EVENT_STATUSES, type EventFormat, type EventPack, type EventStatus } from "@/lib/events/enums";

export { EVENT_FORMATS, EVENT_PACKS, EVENT_STATUSES, type EventFormat, type EventPack, type EventStatus };

export interface IEventProgrammeItem {
  time: string;
  label: string;
}

export interface IEventPhoto {
  url: string;
  caption?: string;
}

export interface IEventPartner {
  name: string;
  url?: string;
  logoUrl?: string;
}

export interface IEventSpeaker {
  name: string;
  role?: string;
}

export interface IEvent {
  _id: Types.ObjectId;
  slug: string;
  title: string;
  tagline: string;
  edition: string;
  pack: EventPack;
  summary: string;
  story: string;
  highlights: string[];
  programme: IEventProgrammeItem[];
  criteria: string[];
  startsAt: Date;
  durationMinutes: number;
  /** Présentiel ou webinaire (absent sur les anciens documents = présentiel). */
  format: EventFormat;
  /** Province de l'événement (absent sur les anciens documents = Kinshasa). */
  province: string;
  /** Commune, ville ou « Territoire de … » de la province ; vide pour un webinaire. */
  commune: string;
  venueName: string;
  /** Adresse exacte : envoyée uniquement aux invités, jamais sur la page publique. */
  venueAddress: string;
  /** Lien de connexion du webinaire : envoyé uniquement aux invités, jamais sur la page publique. */
  meetingUrl: string;
  /** Groupe WhatsApp du webinaire : remis après l'inscription, jamais sur la page publique. */
  whatsappGroupUrl: string;
  seats: number;
  promoCode: string | null;
  coverUrl: string | null;
  gallery: IEventPhoto[];
  thanks: { text: string; partners: IEventPartner[]; speakers: IEventSpeaker[] };
  status: EventStatus;
  statusMessage: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const EventSchema = new Schema<IEvent>(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true, match: /^[a-z0-9-]{3,80}$/ },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    tagline: { type: String, trim: true, maxlength: 200, default: "" },
    edition: { type: String, trim: true, uppercase: true, maxlength: 20, default: "" },
    pack: { type: String, enum: EVENT_PACKS, required: true },
    summary: { type: String, trim: true, maxlength: 400, default: "" },
    story: { type: String, trim: true, maxlength: 6000, default: "" },
    highlights: { type: [String], default: [] },
    programme: { type: [{ _id: false, time: String, label: String }], default: [] },
    criteria: { type: [String], default: [] },
    startsAt: { type: Date, required: true },
    durationMinutes: { type: Number, min: 15, max: 600, default: 90 },
    format: { type: String, enum: EVENT_FORMATS, default: "PRESENTIEL" },
    province: { type: String, trim: true, default: "Kinshasa" },
    commune: { type: String, trim: true, default: "" },
    venueName: { type: String, trim: true, default: "" },
    venueAddress: { type: String, trim: true, default: "" },
    meetingUrl: { type: String, trim: true, default: "" },
    whatsappGroupUrl: { type: String, trim: true, default: "" },
    seats: { type: Number, min: 1, max: 1000, default: 30 },
    promoCode: { type: String, trim: true, uppercase: true, default: null },
    coverUrl: { type: String, default: null },
    gallery: { type: [{ _id: false, url: String, caption: String }], default: [] },
    thanks: {
      text: { type: String, trim: true, maxlength: 3000, default: "" },
      partners: { type: [{ _id: false, name: String, url: String, logoUrl: String }], default: [] },
      speakers: { type: [{ _id: false, name: String, role: String }], default: [] },
    },
    status: { type: String, enum: EVENT_STATUSES, default: "DRAFT" },
    statusMessage: { type: String, trim: true, maxlength: 500, default: "" },
    createdBy: { type: String, required: true },
  },
  { timestamps: true, versionKey: false },
);

EventSchema.index({ status: 1, startsAt: -1 });

const Event = (models.Event as Model<IEvent>) || model<IEvent>("Event", EventSchema);
export default Event;
