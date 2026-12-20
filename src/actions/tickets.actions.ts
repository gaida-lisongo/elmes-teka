"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";

import { getAdminShellAccount } from "@/lib/auth/admin-shell";
import { getPlatformAdmin } from "@/lib/auth/platform-admin";
import Ticket, { TICKET_STATUSES, type TicketStatus } from "@/lib/models/Ticket";
import type { ActionResult } from "@/lib/utils/action-result";
import connectToDb from "@/lib/utils/db";
import { publishAdminEvent, publishTicketEvent } from "@/lib/utils/realtime";

/* Messagerie entre l'admin ELMES et les tenants, vendeurs et partenaires. */

const SESSION_EXPIRED = { success: false, message: "Session administrateur expiree." } as const;

export interface TicketMessageRow {
  id: string;
  authorRole: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface TicketRow {
  id: string;
  authorRole: string;
  authorName: string;
  authorContact: string;
  subject: string;
  status: TicketStatus;
  lastMessage: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TicketThread extends TicketRow {
  messages: TicketMessageRow[];
}

const toRow = (t: {
  _id: Types.ObjectId;
  authorRole: string;
  authorName: string;
  authorContact: string;
  subject: string;
  status: TicketStatus;
  messages: { body: string }[];
  createdAt: Date;
  updatedAt: Date;
}): TicketRow => ({
  id: t._id.toString(),
  authorRole: t.authorRole,
  authorName: t.authorName,
  authorContact: t.authorContact,
  subject: t.subject,
  status: t.status,
  lastMessage: t.messages[t.messages.length - 1]?.body ?? "",
  messageCount: t.messages.length,
  createdAt: t.createdAt.toISOString(),
  updatedAt: t.updatedAt.toISOString(),
});

/* ───── Côté admin ───── */

export interface TicketCounts {
  OUVERT: number;
  REPONDU: number;
  FERME: number;
}

export async function listTicketsForAdmin(status?: TicketStatus): Promise<ActionResult<{ tickets: TicketRow[]; counts: TicketCounts }>> {
  if (!(await getPlatformAdmin())) return SESSION_EXPIRED;
  await connectToDb();

  const filter = status && TICKET_STATUSES.includes(status) ? { status } : {};
  const [tickets, grouped] = await Promise.all([
    Ticket.find(filter)
      .sort({ createdAt: -1 })
      .limit(200)
      .select("authorRole authorName authorContact subject status messages createdAt updatedAt")
      .lean(),
    Ticket.aggregate<{ _id: TicketStatus; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);

  const counts: TicketCounts = { OUVERT: 0, REPONDU: 0, FERME: 0 };
  for (const g of grouped) if (g._id in counts) counts[g._id] += g.count;

  return { success: true, message: "", data: { tickets: tickets.map(toRow), counts } };
}

export async function getTicketThread(id: string): Promise<ActionResult<TicketThread>> {
  if (!(await getPlatformAdmin())) return SESSION_EXPIRED;
  if (!Types.ObjectId.isValid(id)) return { success: false, message: "Ticket introuvable." };
  await connectToDb();
  const ticket = await Ticket.findById(id).lean();
  if (!ticket) return { success: false, message: "Ticket introuvable." };
  return {
    success: true,
    message: "",
    data: {
      ...toRow(ticket),
      messages: ticket.messages.map((m) => ({
        id: m._id.toString(),
        authorRole: m.authorRole,
        authorName: m.authorName,
        body: m.body,
        createdAt: m.createdAt.toISOString(),
      })),
    },
  };
}

export async function replyToTicketAsAdmin(id: string, body: string): Promise<ActionResult<TicketMessageRow>> {
  const admin = await getPlatformAdmin();
  if (!admin) return SESSION_EXPIRED;
  if (!Types.ObjectId.isValid(id)) return { success: false, message: "Ticket introuvable." };
  const text = (body ?? "").trim();
  if (text.length < 1 || text.length > 2000) return { success: false, message: "Message vide ou trop long." };

  await connectToDb();
  const message = { authorRole: "ADMIN" as const, authorName: "ELMES", body: text, createdAt: new Date() };
  const ticket = await Ticket.findByIdAndUpdate(
    id,
    { $push: { messages: message }, $set: { status: "REPONDU" } },
    { new: true },
  )
    .select("messages")
    .lean();
  if (!ticket) return { success: false, message: "Ticket introuvable." };

  const added = ticket.messages[ticket.messages.length - 1];
  const row: TicketMessageRow = { id: added._id.toString(), authorRole: added.authorRole, authorName: added.authorName, body: added.body, createdAt: added.createdAt.toISOString() };

  await publishTicketEvent(id, "ticket.message", { ...row });
  await publishAdminEvent("ticket.updated", { id });
  revalidatePath("/platform/tickets");
  return { success: true, message: "Reponse envoyee.", data: row };
}

export async function closeTicket(id: string): Promise<ActionResult<null>> {
  if (!(await getPlatformAdmin())) return SESSION_EXPIRED;
  if (!Types.ObjectId.isValid(id)) return { success: false, message: "Ticket introuvable." };
  await connectToDb();
  const ticket = await Ticket.findByIdAndUpdate(id, { $set: { status: "FERME" } }).select("_id").lean();
  if (!ticket) return { success: false, message: "Ticket introuvable." };
  await publishTicketEvent(id, "ticket.status", { id, status: "FERME" });
  await publishAdminEvent("ticket.updated", { id });
  revalidatePath("/platform/tickets");
  return { success: true, message: "Ticket ferme.", data: null };
}

/* ───── Côté tenant / vendeur ───── */

/**
 * Créé par un tenant ou un vendeur connecté (identité et tenant recalculés côté serveur à partir de la session,
 * jamais reçus du client). L'auteur « PARTNER » n'a pas encore de session dédiée : il n'est pas couvert par cette action.
 */
export async function createTicket(input: { subject: string; message: string }): Promise<ActionResult<{ id: string }>> {
  const account = await getAdminShellAccount();
  if (!account) return { success: false, message: "Session expiree. Reconnectez-vous." };

  const subject = (input.subject ?? "").trim();
  const message = (input.message ?? "").trim();
  const errors: Record<string, string> = {};
  if (subject.length < 3 || subject.length > 150) errors.subject = "Sujet entre 3 et 150 caracteres.";
  if (message.length < 5 || message.length > 2000) errors.message = "Message entre 5 et 2000 caracteres.";
  if (Object.keys(errors).length) return { success: false, message: "Verifiez les champs indiques.", errors };

  await connectToDb();
  const authorContact = account.user.email || account.user.telephone;
  const ticket = await Ticket.create({
    tenantId: account.account.tenantId ?? null,
    authorRole: account.account.type,
    authorName: account.user.pseudo,
    authorContact,
    subject,
    status: "OUVERT",
    messages: [{ authorRole: account.account.type, authorName: account.user.pseudo, body: message, createdAt: new Date() }],
  });

  await publishAdminEvent("ticket.created", { id: ticket._id.toString(), subject, authorName: account.user.pseudo });
  revalidatePath("/platform/tickets");
  return { success: true, message: "Message envoye au support. Nous revenons vers vous rapidement.", data: { id: ticket._id.toString() } };
}
