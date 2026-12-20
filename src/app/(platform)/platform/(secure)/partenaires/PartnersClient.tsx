"use client";

import { useMemo, useState } from "react";
import type { PartnerRow } from "@/actions/partners.actions";
import StatCard from "@/components/platform/StatCard";
import { Avatar, Empty, PageHeader, Panel, StatusPill, cx, pillButton, table, type Tone } from "@/components/platform/ui";
import { CheckCircleIcon, GroupIcon, PlugInIcon, PlusIcon } from "@/icons";
import { PARTNER_STATUS_LABELS, PARTNER_TYPE_LABELS } from "@/lib/partners/constants";
import PartnerDetailDrawer from "./PartnerDetailDrawer";
import PartnerFormDrawer from "./PartnerFormDrawer";

const STATUS_TONE: Record<PartnerRow["status"], Tone> = {
  ACTIF: "success",
  EN_ATTENTE: "warning",
  SUSPENDU: "neutral",
};

const showDate = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });

export default function PartnersClient({ partners }: { partners: PartnerRow[] }) {
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<PartnerRow | null>(null);

  const stats = useMemo(
    () => ({
      total: partners.length,
      actifs: partners.filter((p) => p.status === "ACTIF").length,
      enAttente: partners.filter((p) => p.status === "EN_ATTENTE").length,
    }),
    [partners],
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        crumbs={[{ label: "Supervision", href: "/platform" }, { label: "Partenaires" }]}
        title="Institutions financières"
        subtitle="IMF, banques et associations pouvant consulter un dossier de financement avec l'accord du tenant."
        actions={
          <button type="button" onClick={() => setFormOpen(true)} className={pillButton.primary}>
            <span className={pillButton.primaryIcon}>
              <PlusIcon />
            </span>
            Initialiser un partenaire
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard index={1} icon={<GroupIcon />} iconColor="brand" label="Partenaires" value={String(stats.total)} hint="comptes créés" />
        <StatCard index={2} icon={<CheckCircleIcon />} iconColor="success" label="Actifs" value={String(stats.actifs)} />
        <StatCard index={3} icon={<PlugInIcon />} iconColor="warning" label="En attente" value={String(stats.enAttente)} />
      </div>

      <Panel index={4} title="Toutes les institutions" subtitle={`${stats.total} partenaire${stats.total > 1 ? "s" : ""}`}>
        {partners.length === 0 ? (
          <Empty
            icon={<PlugInIcon />}
            title="Aucun partenaire pour le moment"
            hint="Initialisez le premier compte d'une IMF ou d'une banque pour qu'elle puisse consulter les dossiers autorisés."
            action={
              <button type="button" onClick={() => setFormOpen(true)} className={pillButton.primary}>
                <span className={pillButton.primaryIcon}>
                  <PlusIcon />
                </span>
                Initialiser un partenaire
              </button>
            }
          />
        ) : (
          <>
            <ul className="space-y-2 md:hidden">
              {partners.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => setSelected(p)} className="flex w-full items-center gap-3 rounded-2xl bg-gray-50 p-3 text-left dark:bg-white/[0.03]">
                    <Avatar name={p.institutionName} seed={p.id} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-gray-900 dark:text-white">{p.institutionName}</span>
                      <span className="block text-xs text-gray-500 dark:text-gray-400">{PARTNER_TYPE_LABELS[p.type]}</span>
                    </span>
                    <StatusPill tone={STATUS_TONE[p.status]}>{PARTNER_STATUS_LABELS[p.status]}</StatusPill>
                  </button>
                </li>
              ))}
            </ul>
            <div className={cx(table.wrap, "hidden md:block")}>
              <table className={table.table}>
                <thead>
                  <tr>
                    {["Institution", "Type", "Contact", "Statut", "Inscrit le"].map((h) => (
                      <th key={h} className={table.th}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {partners.map((p) => (
                    <tr key={p.id} className={cx(table.tr, "cursor-pointer")} onClick={() => setSelected(p)}>
                      <td className={table.td}>
                        <div className="flex items-center gap-3">
                          <Avatar name={p.institutionName} seed={p.id} />
                          <span className="text-sm text-gray-900 dark:text-white">{p.institutionName}</span>
                        </div>
                      </td>
                      <td className={cx(table.td, "text-gray-500 dark:text-gray-400")}>{PARTNER_TYPE_LABELS[p.type]}</td>
                      <td className={table.td}>
                        <p className="text-sm text-gray-700 dark:text-gray-300">{p.contactName || "—"}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{p.contactEmail || p.contactPhone || ""}</p>
                      </td>
                      <td className={table.td}>
                        <StatusPill tone={STATUS_TONE[p.status]}>{PARTNER_STATUS_LABELS[p.status]}</StatusPill>
                      </td>
                      <td className={cx(table.td, "whitespace-nowrap text-gray-500 dark:text-gray-400")}>{showDate(p.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Panel>

      <PartnerFormDrawer open={formOpen} onClose={() => setFormOpen(false)} />
      <PartnerDetailDrawer key={selected?.id ?? "aucun"} partner={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
