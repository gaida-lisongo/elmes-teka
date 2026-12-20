import { model, models, Schema, type Model, type Types } from "mongoose";

/* Ticket de support : fil de discussion entre un tenant, un vendeur ou un partenaire et l'administrateur ELMES. */

export const TICKET_AUTHOR_ROLES = ["TENANT", "SALER", "PARTNER", "ADMIN"] as const;
export type TicketAuthorRole = (typeof TICKET_AUTHOR_ROLES)[number];

export const TICKET_STATUSES = ["OUVERT", "REPONDU", "FERME"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export interface ITicketMessage {
  _id: Types.ObjectId;
  authorRole: TicketAuthorRole;
  authorName: string;
  body: string;
  createdAt: Date;
}

export interface ITicket {
  _id: Types.ObjectId;
  tenantId: Types.ObjectId | null;
  authorRole: TicketAuthorRole;
  authorName: string;
  authorContact: string;
  subject: string;
  status: TicketStatus;
  messages: ITicketMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const TicketMessageSchema = new Schema<ITicketMessage>(
  {
    authorRole: { type: String, enum: TICKET_AUTHOR_ROLES, required: true },
    authorName: { type: String, required: true, trim: true, maxlength: 100 },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const TicketSchema = new Schema<ITicket>(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", default: null, index: true },
    authorRole: { type: String, enum: TICKET_AUTHOR_ROLES, required: true },
    authorName: { type: String, required: true, trim: true, maxlength: 100 },
    authorContact: { type: String, trim: true, maxlength: 150, default: "" },
    subject: { type: String, required: true, trim: true, maxlength: 150 },
    status: { type: String, enum: TICKET_STATUSES, default: "OUVERT" },
    messages: { type: [TicketMessageSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);

TicketSchema.index({ status: 1, createdAt: -1 });

const Ticket = (models.Ticket as Model<ITicket>) || model<ITicket>("Ticket", TicketSchema);
export default Ticket;
