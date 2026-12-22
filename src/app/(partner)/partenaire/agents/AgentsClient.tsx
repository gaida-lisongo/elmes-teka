"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { saveAgent, setAgentActive } from "@/actions/partner-missions.actions";
import ActionMenu from "@/components/console/ActionMenu";
import { Avatar, Empty, PageHeader, Panel, StatusPill, cx, list, pillButton } from "@/components/console/ui";
import { fieldClass, labelClass } from "@/components/partner/mission-forms";
import { Drawer } from "@/components/ui/drawer";
import { GroupIcon, PlusIcon } from "@/icons";
import type { AgentRow } from "@/lib/partners/missions-data";

function AgentForm({ agent, onCancel, onDone }: { agent: AgentRow | null; onCancel: () => void; onDone: (m: string) => void }) {
  const [fullName, setFullName] = useState(agent?.fullName ?? "");
  const [phone, setPhone] = useState(agent?.phone ?? "");
  const [email, setEmail] = useState(agent?.email ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await saveAgent({ id: agent?.id, fullName, phone, email });
    setBusy(false);
    if (!res.success) return setError(res.message);
    onDone(res.message);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block"><span className={labelClass}>Nom complet</span><input required maxLength={120} value={fullName} onChange={(e) => setFullName(e.target.value)} className={fieldClass} /></label>
      <label className="block"><span className={labelClass}>Téléphone (montré au commerçant)</span><input type="tel" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} className={fieldClass} /></label>
      <label className="block"><span className={labelClass}>E-mail (facultatif)</span><input type="email" maxLength={160} value={email} onChange={(e) => setEmail(e.target.value)} className={fieldClass} /></label>
      <p className="text-xs text-gray-500 dark:text-gray-400">Un agent superviseur est une fiche de suivi : il n&apos;a pas de compte de connexion.</p>
      {error && <p role="alert" className="text-sm text-error-600">{error}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" disabled={busy} onClick={onCancel} className={pillButton.ghost}>Annuler</button>
        <button type="submit" disabled={busy} className={cx(pillButton.primary, "!pl-5")}>{busy ? "Enregistrement…" : agent ? "Enregistrer" : "Ajouter l'agent"}</button>
      </div>
    </form>
  );
}

/** Agents superviseurs de l'institution : liste en cartes, création et modification en panneau. */
export default function AgentsClient({ agents }: { agents: AgentRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<{ agent: AgentRow | null } | null>(null);
  const [disabling, setDisabling] = useState<AgentRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const done = (m: string) => { setEditing(null); setDisabling(null); setNotice(m); router.refresh(); };

  async function toggle(agent: AgentRow, active: boolean) {
    setBusy(true);
    setError("");
    const res = await setAgentActive(agent.id, active);
    setBusy(false);
    if (!res.success) return setError(res.message);
    done(res.message);
  }

  const addButton = (
    <button type="button" onClick={() => setEditing({ agent: null })} className={pillButton.primary}>
      <span className={pillButton.primaryIcon}><PlusIcon aria-hidden="true" /></span>Nouvel agent
    </button>
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        crumbs={[{ label: "Espace partenaire", href: "/partenaire" }, { label: "Agents superviseurs" }]}
        title="Agents superviseurs"
        subtitle="Les personnes qui accompagnent les commerçants. Assignez-les depuis le tableau des missions."
        actions={addButton}
      />
      {notice && <p role="status" className="rounded-2xl bg-brand-25 p-3 text-sm text-brand-700 dark:bg-brand-400/10 dark:text-brand-200">{notice}</p>}
      {error && !disabling && <p role="alert" className="text-sm text-error-600">{error}</p>}

      <Panel index={1}>
        {agents.length === 0 ? (
          <Empty icon={<GroupIcon aria-hidden="true" />} title="Aucun agent" hint="Ajoutez un agent pour pouvoir l'assigner à une mission." action={addButton} />
        ) : (
          <ul className={list.grid}>
            {agents.map((a) => (
              <li key={a.id} className={cx(list.card, !a.active && "opacity-70")}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={a.fullName} seed={a.id} />
                    <div className="min-w-0">
                      <button type="button" onClick={() => setEditing({ agent: a })} className={cx("block max-w-full text-left", list.title, list.stretched)}>{a.fullName}</button>
                      <p className={list.sub}>{a.phone || "Sans téléphone"}</p>
                      {a.email && <p className={list.sub}>{a.email}</p>}
                    </div>
                  </div>
                  <div className="relative z-10">
                    <ActionMenu
                      label={`Actions pour ${a.fullName}`}
                      items={[
                        { label: "Modifier", onClick: () => setEditing({ agent: a }) },
                        { label: "Désactiver", danger: true, hidden: !a.active, onClick: () => { setError(""); setDisabling(a); } },
                        { label: "Réactiver", hidden: a.active, disabled: busy, onClick: () => toggle(a, true) },
                      ]}
                    />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <StatusPill tone={a.active ? "success" : "neutral"}>{a.active ? "Actif" : "Désactivé"}</StatusPill>
                  <span className={list.meta}>{a.missions} mission{a.missions > 1 ? "s" : ""} en cours</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Drawer isOpen={editing !== null} onClose={() => setEditing(null)} title={editing?.agent ? "Modifier l'agent" : "Nouvel agent"}>
        {editing && <AgentForm key={editing.agent?.id ?? "new"} agent={editing.agent} onCancel={() => setEditing(null)} onDone={done} />}
      </Drawer>

      <Drawer isOpen={disabling !== null} onClose={() => setDisabling(null)} loading={busy} title="Désactiver l'agent" description={disabling?.fullName}>
        {disabling && (
          <div className="space-y-4">
            <p className="rounded-2xl bg-error-50 p-4 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-300">
              Cet agent ne pourra plus être assigné. Les missions qu&apos;il suit déjà gardent son nom ; vous pourrez le réactiver.
            </p>
            {error && <p role="alert" className="text-sm text-error-600">{error}</p>}
            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" disabled={busy} onClick={() => setDisabling(null)} className={pillButton.ghost}>Annuler</button>
              <button type="button" disabled={busy} onClick={() => toggle(disabling, false)} className="inline-flex h-11 items-center justify-center rounded-full bg-error-600 px-5 text-sm text-white transition hover:bg-error-700 disabled:opacity-60">Désactiver</button>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
