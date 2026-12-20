"use client";

import { useMemo, useState } from "react";
import type { PartnerRow } from "@/actions/partners.actions";
import StatCard from "@/components/platform/StatCard";
import { Avatar, Empty, PageHeader, Panel, StatusPill, cx, list, pillButton, type Tone } from "@/components/platform/ui";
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
          <ul className={list.grid}>
            {partners.map((p) => (
              <li key={p.id} className={list.card}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={p.institutionName} seed={p.id} />
                    <div className="min-w-0">
                      <button type="button" onClick={() => setSelected(p)} className={cx("block text-left", list.title, list.stretched)}>
                        {p.institutionName}
                      </button>
                      <p className={list.sub}>{PARTNER_TYPE_LABELS[p.type]}</p>
                    </div>
                  </div>
                  <StatusPill tone={STATUS_TONE[p.status]}>{PARTNER_STATUS_LABELS[p.status]}</StatusPill>
                </div>
                <div className="mt-4 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-gray-700 dark:text-gray-300">{p.contactName || "Contact non renseigné"}</p>
                    <p className={list.sub}>{p.contactEmail || p.contactPhone || ""}</p>
                  </div>
                  <span className={list.meta}>Inscrit le {showDate(p.createdAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <PartnerFormDrawer open={formOpen} onClose={() => setFormOpen(false)} />
      <PartnerDetailDrawer key={selected?.id ?? "aucun"} partner={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
