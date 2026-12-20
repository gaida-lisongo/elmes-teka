"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Pusher from "pusher-js";
import StatCard from "@/components/platform/StatCard";
import { Empty, PageHeader, Panel, Segmented, StatusPill, cx, type Tone } from "@/components/platform/ui";
import { ChatIcon, CheckCircleIcon, LockIcon } from "@/icons";
import { listTicketsForAdmin, type TicketCounts, type TicketRow } from "@/actions/tickets.actions";
import TicketDrawer from "./TicketDrawer";

const STATUS_LABELS: Record<TicketRow["status"], string> = { OUVERT: "Ouvert", REPONDU: "Répondu", FERME: "Fermé" };
const STATUS_TONE: Record<TicketRow["status"], Tone> = { OUVERT: "warning", REPONDU: "success", FERME: "neutral" };
export const ROLE_LABELS: Record<string, string> = { TENANT: "Tenant", SALER: "Vendeur", PARTNER: "Partenaire", ADMIN: "ELMES" };

const TABS: { value: TicketRow["status"] | ""; label: string }[] = [
  { value: "", label: "Tous" },
  { value: "OUVERT", label: "Ouverts" },
  { value: "REPONDU", label: "Répondus" },
  { value: "FERME", label: "Fermés" },
];

const showDate = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { timeZone: "Africa/Kinshasa", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

const ROLE_AVATAR: Record<string, string> = {
  TENANT: "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400",
  SALER: "bg-blue-light-50 text-blue-light-500 dark:bg-blue-light-500/15 dark:text-blue-light-500",
  PARTNER: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-orange-400",
  ADMIN: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-500",
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export default function TicketsClient({ initialTickets, initialCounts }: { initialTickets: TicketRow[]; initialCounts: TicketCounts }) {
  const [tickets, setTickets] = useState(initialTickets);
  const [counts, setCounts] = useState(initialCounts);
  const [status, setStatus] = useState<TicketRow["status"] | "">("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const reload = useCallback((nextStatus: TicketRow["status"] | "") => {
    startTransition(async () => {
      const res = await listTicketsForAdmin(nextStatus || undefined);
      if (res.success) {
        setTickets(res.data.tickets);
        setCounts(res.data.counts);
      }
    });
  }, []);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (!key || !cluster) return;
    const p = new Pusher(key, { cluster, channelAuthorization: { endpoint: "/api/pusher/auth", transport: "ajax" } });
    const channel = p.subscribe("private-admin-tickets");
    channel.bind_global(() => reload(status));
    return () => {
      p.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const changeStatus = (next: TicketRow["status"] | "") => {
    setStatus(next);
    reload(next);
  };

  const total = counts.OUVERT + counts.REPONDU + counts.FERME;

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        crumbs={[{ label: "Supervision", href: "/platform" }, { label: "Tickets" }]}
        title="Tickets"
        subtitle={`Messages des tenants, vendeurs et partenaires · ${total} ticket${total !== 1 ? "s" : ""} au total.`}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard index={1} icon={<ChatIcon />} iconColor="warning" label="Ouverts" value={String(counts.OUVERT)} hint="en attente de réponse" />
        <StatCard index={2} icon={<CheckCircleIcon />} iconColor="success" label="Répondus" value={String(counts.REPONDU)} hint="réponse envoyée" />
        <StatCard index={3} icon={<LockIcon />} iconColor="brand" label="Fermés" value={String(counts.FERME)} hint="dossier clos" />
      </div>

      <Panel
        index={4}
        title="Boîte de réception"
        subtitle="Mise à jour en temps réel"
        action={
          <span className="hidden sm:block">
            <Segmented
              value={status || "ALL"}
              onChange={(v) => changeStatus(v === "ALL" ? "" : (v as TicketRow["status"]))}
              options={TABS.map((t) => ({ value: t.value || "ALL", label: t.label, count: t.value ? counts[t.value] : total }))}
            />
          </span>
        }
      >
        <div className="mb-4 sm:hidden">
          <Segmented
            value={status || "ALL"}
            onChange={(v) => changeStatus(v === "ALL" ? "" : (v as TicketRow["status"]))}
            options={TABS.map((t) => ({ value: t.value || "ALL", label: t.label, count: t.value ? counts[t.value] : total }))}
          />
        </div>

        {tickets.length === 0 ? (
          <Empty icon={<ChatIcon />} title="Aucun ticket pour le moment" hint="Les messages envoyés depuis les espaces tenant, vendeur ou partenaire arriveront ici, en direct." />
        ) : (
          <ul className="space-y-2.5">
            {tickets.map((t) => {
              const open = t.status === "OUVERT";
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(t.id)}
                    className={cx(
                      "group flex w-full items-start gap-3 rounded-[20px] p-4 text-left transition-all duration-200 hover:-translate-y-0.5",
                      open
                        ? "bg-brand-800 text-white shadow-[0_16px_32px_-18px_rgba(16,43,80,0.8)] dark:bg-brand-500/25"
                        : "bg-gray-50 hover:bg-brand-25 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]"
                    )}
                  >
                    <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-semibold", open ? "bg-white/15 text-white" : ROLE_AVATAR[t.authorRole] ?? ROLE_AVATAR.TENANT)}>
                      {initials(t.authorName)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className={cx("truncate text-sm", open ? "text-white" : "text-gray-900 dark:text-white")}>{t.authorName}</span>
                        <span className={cx("text-xs", open ? "text-white/60" : "text-gray-500 dark:text-gray-400")}>{ROLE_LABELS[t.authorRole] ?? t.authorRole}</span>
                      </span>
                      <span className={cx("mt-1 block truncate text-[15px]", open ? "text-white" : "text-gray-800 dark:text-gray-100")}>{t.subject}</span>
                      <span className={cx("mt-0.5 block truncate text-sm", open ? "text-white/70" : "text-gray-500 dark:text-gray-400")}>{t.lastMessage}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-2">
                      <span className={cx("whitespace-nowrap text-xs", open ? "text-white/60" : "text-gray-500 dark:text-gray-400")}>{showDate(t.updatedAt)}</span>
                      {open ? (
                        <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs text-white ring-1 ring-white/20">{STATUS_LABELS[t.status]}</span>
                      ) : (
                        <StatusPill tone={STATUS_TONE[t.status]}>{STATUS_LABELS[t.status]}</StatusPill>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      {openId && <TicketDrawer key={openId} id={openId} onClose={() => setOpenId(null)} onChanged={() => reload(status)} />}
    </div>
  );
}
