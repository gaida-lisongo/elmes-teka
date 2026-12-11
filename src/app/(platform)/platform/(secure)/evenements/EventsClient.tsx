"use client";

import Link from "next/link";
import { useState } from "react";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { PlusIcon } from "@/icons";
import { EVENT_STATUS_LABELS, PACK_LABELS, TZ } from "@/lib/events/constants";
import type { AdminEventRow } from "@/lib/events/data";
import EventFormDrawer from "./EventFormDrawer";

export const statusColor: Record<AdminEventRow["status"], "success" | "warning" | "error" | "light" | "info" | "primary"> = {
  DRAFT: "light",
  OPEN: "success",
  SCHEDULED: "info",
  DONE: "primary",
  POSTPONED: "warning",
  CANCELLED: "error",
};

const showDate = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { timeZone: TZ, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function EventsClient({ events }: { events: AdminEventRow[] }) {
  const [open, setOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white/90">Evenements TEKA-Talk</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Chaque evenement est publie sur /evenements comme un article. Les demandes d&apos;invitation arrivent ici.
          </p>
        </div>
        <Button startIcon={<PlusIcon />} onClick={() => { setFormKey((k) => k + 1); setOpen(true); }}>
          Nouvel evenement
        </Button>
      </div>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="border-b border-gray-100 dark:border-gray-800">
              <TableRow>
                {["Evenement", "Date", "Commune", "Demandes", "Invites", "Confirmes", "Presents", "Clients", "Etat"].map((h) => (
                  <TableCell key={h} isHeader className="px-5 py-3 text-left text-xs font-medium text-gray-500">{h}</TableCell>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
              {events.length === 0 && (
                <TableRow>
                  <TableCell className="px-5 py-6 text-sm text-gray-500">Aucun evenement. Creez votre premier TEKA-Talk.</TableCell>
                </TableRow>
              )}
              {events.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="px-5 py-3">
                    <Link href={`/platform/evenements/${e.id}`} className="font-semibold text-gray-800 hover:text-brand-500 dark:text-white/90">{e.title}</Link>
                    <p className="text-xs text-gray-500">{[e.edition, `Pack ${PACK_LABELS[e.pack]}`].filter(Boolean).join(" · ")}</p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-5 py-3 text-sm text-gray-600 dark:text-gray-300">{showDate(e.startsAt)}</TableCell>
                  <TableCell className="px-5 py-3 text-sm text-gray-600 dark:text-gray-300">{e.commune}</TableCell>
                  <TableCell className="px-5 py-3 text-sm text-gray-800 dark:text-white/90">{e.requests.total} / {e.seats}</TableCell>
                  <TableCell className="px-5 py-3 text-sm text-gray-600 dark:text-gray-300">{e.requests.INVITED + e.requests.CONFIRMED + e.requests.ATTENDED + e.requests.CUSTOMER}</TableCell>
                  <TableCell className="px-5 py-3 text-sm text-gray-600 dark:text-gray-300">{e.requests.CONFIRMED + e.requests.ATTENDED + e.requests.CUSTOMER}</TableCell>
                  <TableCell className="px-5 py-3 text-sm text-gray-600 dark:text-gray-300">{e.requests.ATTENDED + e.requests.CUSTOMER}</TableCell>
                  <TableCell className="px-5 py-3 text-sm font-semibold text-gray-800 dark:text-white/90">{e.requests.CUSTOMER}</TableCell>
                  <TableCell className="px-5 py-3">
                    <Badge size="sm" color={statusColor[e.status]}>{EVENT_STATUS_LABELS[e.status]}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <EventFormDrawer key={formKey} open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
