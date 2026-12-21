"use client";

import Link from "next/link";
import { useEffect, useState, useCallback, useRef, useSyncExternalStore } from "react";
import Pusher from "pusher-js";
import { BellIcon, CheckLineIcon, CloseLineIcon, BoxIcon, DollarLineIcon, AlertIcon } from "@/icons";
import { Drawer } from "@/components/ui/drawer";
import Money from "@/components/common/Money";
import { Empty, Segmented, StatusPill, cx } from "@/components/console/ui";
import { useAdminShell } from "@/context/AdminShellContext";
import { useExercice } from "@/context/ExerciceContext";
import type { Currency } from "@/lib/utils/money";
import { bindAudioUnlock, isSoundMuted, playNotificationSound, setSoundMuted } from "@/lib/notifications/sound";
import {
  dayGroupKey,
  dayLabel,
  relativeTime,
  KIND_FILTER_LABEL,
  KIND_LABEL,
  type NotificationKind,
} from "@/lib/notifications/format";
import {
  getTenantSupplyRequests,
  reviewSupplyRequest,
  getTenantExpenses,
  reviewExpense,
  getTenantSaleCancellations,
  reviewSaleCancellation,
} from "@/actions/workspace.actions";

interface NotificationItem {
  id: string;
  type: NotificationKind;
  reference: string;
  store: string;
  agent?: string;
  productCount?: number;
  lineCount?: number;
  amount?: number;
  currency?: Currency;
  reason?: string;
  createdAt: string;
}

type Filter = "ALL" | NotificationKind;

const KIND_STYLE: Record<NotificationKind, { icon: typeof BoxIcon; chip: string }> = {
  supply: { icon: BoxIcon, chip: "bg-brand-50 text-brand-600 dark:bg-brand-400/15 dark:text-brand-300" },
  expense: { icon: DollarLineIcon, chip: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400" },
  cancel: { icon: AlertIcon, chip: "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-400" },
};

const nowMs = () => Date.now();

function subscribeMobile(cb: () => void) {
  const mq = window.matchMedia("(max-width: 639px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n > 1 ? many : one}`;
}

export default function NotificationDropdown() {
  const { account } = useAdminShell();
  const { currentSlug } = useExercice();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [now, setNow] = useState(nowMs);
  const [muted, setMuted] = useState(false);
  const seenRef = useRef<Set<string> | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const isMobile = useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia("(max-width: 639px)").matches,
    () => false,
  );

  const load = useCallback(async () => {
    if (account.type !== "TENANT") return;
    const [supplyRes, expenseRes, cancelRes] = await Promise.all([
      getTenantSupplyRequests(),
      getTenantExpenses(),
      getTenantSaleCancellations(),
    ]);
    const merged: NotificationItem[] = [
      ...(supplyRes.success
        ? supplyRes.data.map((s) => ({
            id: s.id,
            type: "supply" as const,
            reference: s.reference,
            store: s.store,
            productCount: s.productCount,
            createdAt: s.createdAt,
          }))
        : []),
      ...(expenseRes.success
        ? expenseRes.data.map((e) => ({
            id: e.id,
            type: "expense" as const,
            reference: e.reference,
            store: e.store,
            agent: e.agent,
            amount: e.totalAmount,
            currency: e.currency as Currency,
            lineCount: e.lineCount,
            createdAt: e.createdAt,
          }))
        : []),
      ...(cancelRes.success
        ? cancelRes.data.map((c) => ({
            id: c.id,
            type: "cancel" as const,
            reference: c.reference,
            store: c.store,
            agent: c.agent || undefined,
            amount: c.totalAmount,
            currency: c.currency as Currency,
            reason: c.reason,
            createdAt: c.createdAt,
          }))
        : []),
    ];
    merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const ids = new Set(merged.map((m) => m.type + "-" + m.id));
    if (seenRef.current && merged.some((m) => !seenRef.current!.has(m.type + "-" + m.id))) playNotificationSound();
    seenRef.current = ids;
    setItems(merged);
    setNow(nowMs());
    setLoaded(true);
  }, [account.type]);

  useEffect(() => {
    bindAudioUnlock();
    queueMicrotask(() => setMuted(isSoundMuted()));
  }, []);

  useEffect(() => {
    queueMicrotask(load);
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (!key || !cluster || !account.tenantId) return;
    const p = new Pusher(key, {
      cluster,
      channelAuthorization: {
        endpoint: "/api/pusher/auth",
        transport: "ajax",
      },
    });
    const channels = ["stocks", "commandes", "depenses"].map((resource) =>
      p.subscribe("private-tenant-" + account.tenantId + "-" + resource),
    );
    channels.forEach((channel) => channel.bind_global(() => load()));
    return () => {
      p.disconnect();
    };
  }, [account.tenantId, account.type, load]);

  // Popover ordinateur : fermeture au clic extérieur et à Échap.
  useEffect(() => {
    if (!open || isMobile) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, isMobile]);

  const decide = async (item: NotificationItem, decision: "APPROVED" | "REJECTED") => {
    if (item.type === "supply") await reviewSupplyRequest(item.id, decision);
    else if (item.type === "expense") await reviewExpense(item.id, decision);
    else await reviewSaleCancellation(item.id, decision);
    await load();
  };

  if (account.type !== "TENANT") return null;

  const count = items.length;
  const countOf = (k: NotificationKind) => items.filter((i) => i.type === k).length;
  const visible = filter === "ALL" ? items : items.filter((i) => i.type === filter);

  const groups: Array<{ key: string; label: string; rows: NotificationItem[] }> = [];
  for (const it of visible) {
    const key = dayGroupKey(it.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.rows.push(it);
    else groups.push({ key, label: dayLabel(it.createdAt, now), rows: [it] });
  }

  const hrefOf = (it: NotificationItem) =>
    it.type === "supply" && currentSlug ? `/stocks/${currentSlug}` : "/comptabilite/journal";

  const subtitle = count > 0 ? `${plural(count, "demande", "demandes")} à traiter` : "Tout est à jour";

  const soundToggle = (
    <button
      type="button"
      aria-pressed={muted}
      onClick={() => {
        setSoundMuted(!muted);
        setMuted(!muted);
      }}
      className="inline-flex h-9 items-center rounded-full bg-gray-100 px-3 text-xs text-gray-600 transition hover:bg-gray-200 dark:bg-white/[0.06] dark:text-gray-300"
    >
      {muted ? "Son coupé" : "Son activé"}
    </button>
  );

  const filters = (
    <div className="px-5 pb-3">
      <Segmented<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: "ALL", label: "Toutes", count },
          ...(["expense", "supply", "cancel"] as const)
            .filter((k) => countOf(k) > 0 || filter === k)
            .map((k) => ({ value: k as Filter, label: KIND_FILTER_LABEL[k], count: countOf(k) })),
        ]}
      />
    </div>
  );

  const list = (
    <div className="px-3 pb-4">
      {!loaded && <p className="px-3 py-10 text-center text-sm text-gray-500">Chargement…</p>}
      {loaded && visible.length === 0 && (
        <div className="px-2 pt-2">
          <Empty
            icon={<BellIcon />}
            title="Aucune demande à traiter"
            hint="Les dépenses, approvisionnements et annulations de vente à valider apparaîtront ici."
          />
        </div>
      )}
      {groups.map((g) => (
        <section key={g.key} className="mt-1">
          <h6 className="px-3 pb-1.5 pt-3 text-xs font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500">{g.label}</h6>
          <ul className="space-y-1.5">
            {g.rows.map((it) => {
              const st = KIND_STYLE[it.type];
              const Icon = st.icon;
              const sentence =
                it.type === "supply"
                  ? `${it.store} · ${plural(it.productCount ?? 0, "produit", "produits")}`
                  : it.type === "expense"
                    ? `${it.store}${it.agent ? " · " + it.agent : ""} · ${plural(it.lineCount ?? 0, "ligne", "lignes")}`
                    : `${it.store}${it.reason ? " · Motif : " + it.reason : ""}`;
              return (
                <li
                  key={it.type + "-" + it.id}
                  className="relative rounded-2xl bg-brand-25 p-3 transition hover:bg-brand-50 dark:bg-white/[0.04] dark:hover:bg-white/[0.07]"
                >
                  <div className="flex gap-3">
                    <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-full [&_svg]:h-5 [&_svg]:w-5", st.chip)}>
                      <Icon />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={hrefOf(it)}
                          onClick={() => setOpen(false)}
                          className="truncate text-sm font-medium text-brand-800 after:absolute after:inset-0 after:rounded-2xl dark:text-white"
                        >
                          {KIND_LABEL[it.type]} · {it.reference}
                        </Link>
                        <span className="flex shrink-0 items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                          {relativeTime(it.createdAt, now)}
                          <span className="h-2 w-2 rounded-full bg-brand-400" aria-label="À traiter" />
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-sm text-gray-600 dark:text-gray-300">
                        {sentence}
                        {it.amount !== undefined && it.currency && (
                          <>
                            {" · "}
                            <Money amount={it.amount} currency={it.currency} className="font-medium text-gray-800 dark:text-white" />
                          </>
                        )}
                      </p>
                      <div className="relative z-10 mt-2.5 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => decide(it, "APPROVED")}
                          className="inline-flex h-11 items-center gap-1.5 rounded-full bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 sm:h-9"
                        >
                          <CheckLineIcon className="h-4 w-4" />
                          Valider
                        </button>
                        <button
                          type="button"
                          onClick={() => decide(it, "REJECTED")}
                          className="inline-flex h-11 items-center gap-1.5 rounded-full bg-white px-4 text-sm text-error-600 ring-1 ring-error-200 transition hover:bg-error-50 dark:bg-white/[0.05] dark:text-error-400 dark:ring-error-500/30 sm:h-9"
                        >
                          <CloseLineIcon className="h-4 w-4" />
                          Rejeter
                        </button>
                        <StatusPill tone="warning">En attente</StatusPill>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={count > 0 ? `Notifications, ${count} à traiter` : "Notifications"}
        aria-expanded={open}
        className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white text-gray-600 shadow-[0_1px_2px_rgba(16,43,80,0.08)] transition hover:bg-gray-50 dark:bg-white/[0.08] dark:text-gray-200 dark:hover:bg-white/[0.12]"
      >
        <BellIcon className="h-5 w-5" />
        {count > 0 && (
          <>
            <span className="absolute right-2 top-2 h-2.5 w-2.5 animate-ping rounded-full bg-brand-400/60 motion-reduce:animate-none" aria-hidden="true" />
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1 text-[11px] font-medium text-white ring-2 ring-white dark:ring-[#0A1526]">
              {count > 9 ? "9+" : count}
            </span>
          </>
        )}
      </button>

      {open && !isMobile && (
        <div className="absolute right-0 top-full z-40 mt-3 flex max-h-[min(640px,calc(100dvh-7rem))] w-[400px] flex-col overflow-hidden rounded-[26px] bg-white shadow-[0_24px_60px_-18px_rgba(16,43,80,0.35)] dark:bg-[#0A1526] dark:shadow-[0_24px_60px_-18px_rgba(0,0,0,0.7)] dark:ring-1 dark:ring-white/10">
          <div className="px-5 pb-3 pt-5">
            <div className="flex items-start justify-between gap-3">
              <h5 className="text-lg font-normal text-brand-800 dark:text-white">Notifications</h5>
              {soundToggle}
            </div>
            <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{subtitle}</p>
          </div>
          {filters}
          <div className="min-h-0 flex-1 overflow-y-auto">{list}</div>
        </div>
      )}

      {isMobile && (
        <Drawer isOpen={open} onClose={() => setOpen(false)} title="Notifications" description={subtitle}>
          <div className="-mx-5 -mt-1">
            <div className="flex justify-end px-5 pb-2">{soundToggle}</div>
            {filters}
            {list}
          </div>
        </Drawer>
      )}
    </div>
  );
}
