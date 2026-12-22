"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type DragEvent } from "react";

import { assignAgent } from "@/actions/partner-missions.actions";
import Money from "@/components/common/Money";
import ActionMenu from "@/components/console/ActionMenu";
import { Avatar, Empty, PageHeader, Panel, StatusPill, cx, list, pillButton } from "@/components/console/ui";
import { ResponseForm, type ResponseKind } from "@/components/partner/mission-forms";
import { SHARE_STATUS_TONE, showDate, showDateTime } from "@/components/partner/share-ui";
import { Drawer } from "@/components/ui/drawer";
import { TaskIcon } from "@/icons";
import { MEETING_MODE_LABELS, MISSION_STAGES, STAGE_LABELS, STAGE_STATE_LABELS, formatMeeting, type MissionStage } from "@/lib/partners/missions";
import type { AgentRow, MissionRow } from "@/lib/partners/missions-data";
import { SHARE_STATUS_LABELS } from "@/lib/partners/sharing";

type Panel_ = { type: "detail" | "agent"; id: string } | { type: "move"; id: string; to: ResponseKind };

const DOTS: Record<MissionStage, string> = {
  NOUVELLE: "bg-warning-500",
  RDV: "bg-blue-light-500",
  ANALYSE: "bg-brand-400",
  VALIDE: "bg-success-500",
  CLOS: "bg-gray-400",
};

const moveLabel = (m: MissionRow, to: MissionStage) =>
  to === "RDV"
    ? m.stage === "RDV" ? "Modifier le rendez-vous" : "Fixer un rendez-vous"
    : to === "VALIDE"
      ? "Valider le dossier"
      : to === "ANALYSE"
        ? "Déplacer vers « Analyse en cours »"
        : m.stage === "NOUVELLE" ? "Refuser la demande" : "Clore la mission";

/** Kanban des missions : une carte par demande, déplacée par le menu « ··· » ou par glisser-déposer. */
export default function MissionsClient({ missions, agents }: { missions: MissionRow[]; agents: AgentRow[] }) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel_ | null>(null);
  const [dragged, setDragged] = useState<MissionRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const boardRef = useRef<HTMLDivElement>(null);

  // Sur téléphone, une seule colonne est visible : ouvrir sur la première qui contient des cartes.
  useEffect(() => {
    const board = boardRef.current;
    if (!board || window.innerWidth >= 640) return;
    const column = board.querySelector<HTMLElement>('[data-cards="true"]');
    if (column) board.scrollLeft = column.offsetLeft;
  }, []);

  const selected = missions.find((m) => m.id === panel?.id) ?? null;
  const activeAgents = agents.filter((a) => a.active);

  const open = (p: Panel_) => { setError(""); setNotice(""); setPanel(p); };
  const close = () => setPanel(null);
  const done = (message: string) => { close(); setNotice(message); router.refresh(); };

  function drop(e: DragEvent, stage: MissionStage) {
    e.preventDefault();
    const m = dragged;
    setDragged(null);
    if (!m || m.stage === stage) return;
    if (stage === "NOUVELLE" || !m.targets.includes(stage)) return setNotice(`« ${m.tenantName} » ne peut pas passer à « ${STAGE_LABELS[stage]} ».`);
    open({ type: "move", id: m.id, to: stage });
  }

  async function assign(shareId: string, agentId: string) {
    setBusy(true);
    setError("");
    const res = await assignAgent(shareId, agentId);
    setBusy(false);
    if (!res.success) return setError(res.message);
    done(res.message);
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        crumbs={[{ label: "Espace partenaire", href: "/partenaire" }, { label: "Missions" }]}
        title="Missions"
        subtitle="Suivez chaque demande, de la réponse à la validation du dossier."
        actions={<Link href="/partenaire/agents" className={pillButton.ghost}>Agents superviseurs</Link>}
      />

      {notice && <p role="status" className="rounded-2xl bg-brand-25 p-3 text-sm text-brand-700 dark:bg-brand-400/10 dark:text-brand-200">{notice}</p>}

      {missions.length === 0 ? (
        <Panel index={1}>
          <Empty icon={<TaskIcon aria-hidden="true" />} title="Aucune mission" hint="Les demandes des commerçants apparaîtront ici dès leur réception." />
        </Panel>
      ) : (
        /* Défilement horizontal propre au tableau : la page elle-même ne défile jamais de côté. */
        <div ref={boardRef} className="platform-rise relative flex min-w-0 snap-x gap-3 overflow-x-auto pb-3">
          {MISSION_STAGES.map((stage) => {
            const cards = missions.filter((m) => m.stage === stage);
            const droppable = dragged !== null && stage !== "NOUVELLE" && dragged.stage !== stage && dragged.targets.includes(stage);
            return (
              <section
                key={stage}
                aria-label={STAGE_LABELS[stage]}
                data-cards={cards.length > 0}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => drop(e, stage)}
                className={cx(
                  "flex min-h-[460px] w-[82%] shrink-0 snap-start flex-col rounded-[26px] bg-white p-3 shadow-[0_1px_2px_rgba(16,43,80,0.04),0_8px_24px_-12px_rgba(16,43,80,0.08)] dark:bg-white/[0.04] dark:shadow-none sm:w-[270px] xl:w-auto xl:min-w-[200px] xl:flex-1",
                  droppable && "ring-2 ring-brand-400",
                )}
              >
                <header className="mb-3 flex items-center justify-between gap-2 px-1">
                  <h2 className="flex min-w-0 items-center gap-2 text-[15px] text-gray-900 dark:text-white">
                    <span aria-hidden="true" className={cx("h-2 w-2 shrink-0 rounded-full", DOTS[stage])} />
                    <span className="min-w-0 leading-5">{STAGE_LABELS[stage]}</span>
                  </h2>
                  <span className="num rounded-full bg-gray-100 px-2 text-xs text-gray-600 dark:bg-white/10 dark:text-gray-300">{cards.length}</span>
                </header>
                {cards.length === 0 && <p className="rounded-2xl bg-gray-50/70 px-3 py-6 text-center text-xs text-gray-500 dark:bg-white/[0.02] dark:text-gray-400">Aucune demande</p>}
                <ul className="space-y-2">
                  {cards.map((m) => (
                    <li
                      key={m.id}
                      draggable={m.targets.length > 0}
                      onDragStart={(e) => { e.dataTransfer.setData("text/plain", m.id); e.dataTransfer.effectAllowed = "move"; setDragged(m); }}
                      onDragEnd={() => setDragged(null)}
                      className={list.card}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div className="min-w-0">
                          <button type="button" onClick={() => open({ type: "detail", id: m.id })} className={cx("block max-w-full text-left", list.title, "!whitespace-normal break-words", list.stretched)}>{m.tenantName}</button>
                          <p className={list.sub}>{m.anneeLabels.join(", ")}</p>
                        </div>
                        <div className="relative z-10 -mr-2 -mt-1.5">
                          <ActionMenu
                            label={`Actions pour ${m.tenantName}`}
                            items={[
                              ...m.targets.map((to) => ({ label: moveLabel(m, to), danger: to === "CLOS", onClick: () => open({ type: "move", id: m.id, to: to as ResponseKind }) })),
                              { label: m.agentId ? "Changer d'agent" : "Assigner un agent", hidden: m.stage === "CLOS", onClick: () => open({ type: "agent", id: m.id }) },
                              { label: "Voir le détail", onClick: () => open({ type: "detail", id: m.id }) },
                            ]}
                          />
                        </div>
                      </div>
                      <p className={cx(list.meta, "mt-2")}>Reçue le {showDate(m.requestedAt)}</p>
                      {m.approval && stage === "VALIDE" && (
                        <p className={cx(list.amount, "mt-2")}><Money amount={m.approval.amount} currency={m.approval.currency} /></p>
                      )}
                      {m.rendezVous && stage !== "CLOS" && <p className="mt-2 text-xs text-gray-700 dark:text-gray-300">RDV : {formatMeeting(m.rendezVous.at)}</p>}
                      {m.agentName && (
                        <p className="mt-2 flex min-w-0 items-center gap-2 text-xs text-gray-700 dark:text-gray-300">
                          <Avatar name={m.agentName} seed={m.agentId ?? undefined} size="sm" />
                          <span className="min-w-0 break-words">{m.agentName}</span>
                        </p>
                      )}
                      {stage === "CLOS" && <div className="mt-2"><StatusPill tone={SHARE_STATUS_TONE[m.status]}>{m.status === "ACCEPTE" ? "Close" : SHARE_STATUS_LABELS[m.status]}</StatusPill></div>}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      <Drawer isOpen={panel?.type === "detail" && !!selected} onClose={close} title={selected?.tenantName ?? "Mission"} description={selected ? STAGE_STATE_LABELS[selected.stage] : undefined}>
        {selected && (
          <div className="space-y-5">
            <dl className="space-y-3 rounded-2xl bg-gray-50 p-4 text-sm text-gray-900 dark:bg-white/[0.03] dark:text-white">
              <div><dt className={list.meta}>Exercices</dt><dd>{selected.anneeLabels.join(", ")}</dd></div>
              <div><dt className={list.meta}>Demande reçue</dt><dd>{showDate(selected.requestedAt)}</dd></div>
              {selected.message && <div><dt className={list.meta}>Message du commerçant</dt><dd className="break-words">{selected.message}</dd></div>}
              {selected.rendezVous && (
                <div>
                  <dt className={list.meta}>Rendez-vous (heure de Kinshasa)</dt>
                  <dd>{formatMeeting(selected.rendezVous.at)}</dd>
                  <dd className="break-words text-xs text-gray-600 dark:text-gray-300">{MEETING_MODE_LABELS[selected.rendezVous.mode]} · {selected.rendezVous.place}</dd>
                </div>
              )}
              {selected.approval && (
                <div>
                  <dt className={list.meta}>Montant accordé</dt>
                  <dd><Money amount={selected.approval.amount} currency={selected.approval.currency} /> sur {selected.approval.durationMonths} mois</dd>
                </div>
              )}
              <div><dt className={list.meta}>Agent superviseur</dt><dd>{selected.agentName ?? "Non assigné"}</dd></div>
            </dl>
            <div className="flex flex-wrap gap-2">
              {selected.status === "ACCEPTE" && selected.anneeIds.map((id, i) => (
                <Link key={id} href={`/partenaire/dossiers/${selected.id}/${id}`} className={cx(pillButton.primary, "!pl-5")}>Ouvrir : {selected.anneeLabels[i]}</Link>
              ))}
              {selected.stage !== "CLOS" && <button type="button" onClick={() => open({ type: "agent", id: selected.id })} className={pillButton.ghost}>{selected.agentId ? "Changer d'agent" : "Assigner un agent"}</button>}
            </div>
            <div>
              <p className="mb-2 text-sm text-gray-900 dark:text-white">Historique</p>
              {selected.history.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400">Aucune action enregistrée sur cette demande.</p>
              ) : (
                <ol className="space-y-2">
                  {selected.history.map((h, i) => (
                    <li key={`${h.at}-${i}`} className="rounded-2xl bg-gray-50 px-4 py-3 dark:bg-white/[0.03]">
                      <p className="break-words text-sm text-gray-900 dark:text-white">{h.label}</p>
                      {h.note && <p className="mt-1 whitespace-pre-line break-words text-sm text-gray-600 dark:text-gray-300">Note : {h.note}</p>}
                      <p className={cx(list.meta, "break-words")}>{showDateTime(h.at)} · {h.by}</p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
      </Drawer>

      <Drawer isOpen={panel?.type === "agent" && !!selected} onClose={close} loading={busy} title={selected?.agentId ? "Changer d'agent" : "Assigner un agent"} description={selected?.tenantName}>
        {selected && (
          <div className="space-y-3">
            {activeAgents.length === 0 ? (
              <Empty icon={<TaskIcon aria-hidden="true" />} title="Aucun agent actif" hint="Ajoutez d'abord un agent superviseur." action={<Link href="/partenaire/agents" className={pillButton.ghost}>Gérer les agents</Link>} />
            ) : (
              <ul className="space-y-2">
                {activeAgents.map((a) => (
                  <li key={a.id}>
                    <button type="button" disabled={busy || a.id === selected.agentId} onClick={() => assign(selected.id, a.id)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-gray-50 px-4 py-3 text-left transition hover:bg-brand-25 disabled:ring-2 disabled:ring-brand-400 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]">
                      <Avatar name={a.fullName} seed={a.id} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-gray-900 dark:text-white">{a.fullName}</span>
                        <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{a.phone || "Sans téléphone"} · {a.missions} mission{a.missions > 1 ? "s" : ""} en cours</span>
                      </span>
                      {a.id === selected.agentId && <StatusPill tone="brand">Assigné</StatusPill>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {error && <p role="alert" className="text-sm text-error-600">{error}</p>}
            {selected.agentId && <button type="button" disabled={busy} onClick={() => assign(selected.id, "")} className={pillButton.ghost}>Retirer l&apos;agent</button>}
          </div>
        )}
      </Drawer>

      <Drawer isOpen={panel?.type === "move" && !!selected} onClose={close} loading={busy} title={panel?.type === "move" && selected ? moveLabel(selected, panel.to) : "Étape"} description={selected?.tenantName}>
        {selected && panel?.type === "move" && (
          <ResponseForm key={`${selected.id}-${panel.to}`} shareId={selected.id} kind={panel.to} refusing={panel.to === "CLOS" && selected.stage === "NOUVELLE"} onCancel={close} onDone={done} onBusy={setBusy} />
        )}
      </Drawer>
    </div>
  );
}
