import { model, models, Schema, type Model, type Types } from "mongoose";

/* Demande d'invitation à un événement, puis suivi jusqu'à l'achat d'un pack. */

import { PLACES, REQUEST_STATUSES, type Place, type RequestStatus } from "@/lib/events/enums";

export { REQUEST_STATUSES, type RequestStatus };

export interface IEventRequest {
  _id: Types.ObjectId;
  eventId: Types.ObjectId;
  fullName: string;
  /** Format international sans + : 243XXXXXXXXX. */
  phone: string;
  /** Province de l'inscrit (absent sur les anciennes demandes = Kinshasa). */
  province: string;
  commune: string;
  metier: string;
  sellers: string;
  stores: string;
  /** Réponses de qualification (étape facultative), vides si la personne ne les a pas données. */
  salesTracking: string;
  timing: string;
  status: RequestStatus;
  /** Place choisie dans le catalogue WhatsApp, saisie par l'administrateur à la confirmation. */
  place: Place | null;
  /** Code personnel d'invitation (QR) : créé à l'invitation. */
  inviteCode: string | null;
  invitedAt: Date | null;
  confirmedAt: Date | null;
  checkedInAt: Date | null;
  note: string;
  tracking: {
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    utmContent?: string;
    fbclid?: string;
    fbp?: string;
    fbc?: string;
    pageUrl?: string;
    ip?: string;
    userAgent?: string;
  };
  metaEventId: string;
  createdAt: Date;
  updatedAt: Date;
}

const EventRequestSchema = new Schema<IEventRequest>(
  {
    eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true },
    fullName: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, match: /^243\d{9}$/ },
    province: { type: String, trim: true, default: "Kinshasa" },
    commune: { type: String, required: true, trim: true },
    metier: { type: String, required: true, trim: true, maxlength: 80 },
    sellers: { type: String, trim: true, default: "" },
    stores: { type: String, trim: true, default: "" },
    salesTracking: { type: String, trim: true, default: "" },
    timing: { type: String, trim: true, default: "" },
    status: { type: String, enum: REQUEST_STATUSES, default: "REQUESTED" },
    place: { type: String, enum: [...PLACES, null], default: null },
    inviteCode: { type: String, default: null },
    invitedAt: { type: Date, default: null },
    confirmedAt: { type: Date, default: null },
    checkedInAt: { type: Date, default: null },
    note: { type: String, trim: true, maxlength: 500, default: "" },
    tracking: {
      utmSource: String,
      utmMedium: String,
      utmCampaign: String,
      utmContent: String,
      fbclid: String,
      fbp: String,
      fbc: String,
      pageUrl: String,
      ip: String,
      userAgent: String,
    },
    metaEventId: { type: String, required: true },
  },
  { timestamps: true, versionKey: false },
);

// Une seule demande par numéro et par événement.
EventRequestSchema.index({ eventId: 1, phone: 1 }, { unique: true });
EventRequestSchema.index({ inviteCode: 1 }, { unique: true, partialFilterExpression: { inviteCode: { $type: "string" } } });
EventRequestSchema.index({ phone: 1 });

const EventRequest = (models.EventRequest as Model<IEventRequest>) || model<IEventRequest>("EventRequest", EventRequestSchema);
export default EventRequest;
