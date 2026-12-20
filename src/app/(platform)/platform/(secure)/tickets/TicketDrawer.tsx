"use client";

import { useEffect, useRef, useState } from "react";
import Pusher from "pusher-js";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import TextArea from "@/components/form/input/TextArea";
import { Drawer } from "@/components/ui/drawer";
import { PaperPlaneIcon, LockIcon } from "@/icons";
import { closeTicket, getTicketThread, replyToTicketAsAdmin, type TicketMessageRow, type TicketThread } from "@/actions/tickets.actions";
import { ROLE_LABELS } from "./TicketsClient";

const showDateTime = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { timeZone: "Africa/Kinshasa", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

export default function TicketDrawer({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const [thread, setThread] = useState<TicketThread | null>(null);
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    getTicketThread(id).then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success) setThread(res.data);
      else setError(res.message);
    });
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (!key || !cluster) return;
    const p = new Pusher(key, { cluster, channelAuthorization: { endpoint: "/api/pusher/auth", transport: "ajax" } });
    const channel = p.subscribe(`private-ticket-${id}`);
    channel.bind("ticket.message", (message: TicketMessageRow) => {
      setThread((current) => (current && !current.messages.some((m) => m.id === message.id) ? { ...current, messages: [...current.messages, message] } : current));
    });
    channel.bind("ticket.status", (payload: { status: TicketThread["status"] }) => {
      setThread((current) => (current ? { ...current, status: payload.status } : current));
    });
    return () => {
      p.disconnect();
    };
  }, [id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [thread?.messages.length]);

  const send = async () => {
    const body = reply.trim();
    if (!body) return;
    setSending(true);
    setError("");
    const res = await replyToTicketAsAdmin(id, body);
    setSending(false);
    if (!res.success) return setError(res.message);
    setReply("");
    onChanged();
  };

  const close = async () => {
    setSending(true);
    const res = await closeTicket(id);
    setSending(false);
    if (!res.success) return setError(res.message);
    onChanged();
  };

  return (
    <Drawer isOpen onClose={onClose} loading={loading} size="lg" title={thread ? thread.subject : "Ticket"} description={thread ? `${thread.authorName} (${ROLE_LABELS[thread.authorRole] ?? thread.authorRole})` : undefined}>
      {error && <p className="mb-3 text-sm text-error-500">{error}</p>}

      {thread && (
        <div className="flex flex-col">
          <div className="mb-4 flex items-center justify-between">
            <Badge size="sm" color={thread.status === "OUVERT" ? "warning" : thread.status === "REPONDU" ? "success" : "light"}>
              {thread.status === "OUVERT" ? "Ouvert" : thread.status === "REPONDU" ? "Repondu" : "Ferme"}
            </Badge>
            {thread.status !== "FERME" && (
              <Button variant="outline" size="sm" startIcon={<LockIcon />} onClick={close} disabled={sending}>
                Fermer le ticket
              </Button>
            )}
          </div>

          <div className="flex max-h-[50vh] flex-col gap-3 overflow-y-auto rounded-xl border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-900/40">
            {thread.messages.map((m) => {
              const fromAdmin = m.authorRole === "ADMIN";
              return (
                <div key={m.id} className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${fromAdmin ? "self-end bg-brand-500 text-white" : "self-start bg-white text-gray-700 shadow-theme-xs dark:bg-gray-800 dark:text-gray-200"}`}>
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  <p className={`mt-1 text-[11px] ${fromAdmin ? "text-white/70" : "text-gray-400"}`}>
                    {fromAdmin ? "ELMES" : m.authorName} · {showDateTime(m.createdAt)}
                  </p>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          {thread.status !== "FERME" ? (
            <div className="mt-4 space-y-2">
              <TextArea rows={3} value={reply} onChange={setReply} placeholder="Votre reponse..." disabled={sending} ariaLabel="Reponse au ticket" />
              <div className="flex justify-end">
                <Button onClick={send} loading={sending} disabled={!reply.trim()} startIcon={<PaperPlaneIcon />}>
                  Envoyer
                </Button>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-gray-500">Ce ticket est ferme. Rouvrez la discussion en creant un nouveau ticket si besoin.</p>
          )}
        </div>
      )}
    </Drawer>
  );
}
