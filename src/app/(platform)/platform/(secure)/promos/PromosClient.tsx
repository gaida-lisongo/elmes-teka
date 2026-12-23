"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createPlatformPromo, updatePlatformPromo, updatePlatformPromoFlags } from "@/actions/platform.actions";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { Drawer } from "@/components/ui/drawer";
import PromoPlansField from "@/components/platform/PromoPlansField";
import ActionMenu from "@/components/console/ActionMenu";
import { Empty, PageHeader, Panel, ProgressLine, StatusPill, cx, list, pillButton, type Tone } from "@/components/console/ui";
import { BoltIcon, PlusIcon } from "@/icons";
import { PLAN_KEYS, promoPlansLabel, type Plan } from "@/lib/payments/plans";
import type { PlatformPromoRow } from "@/lib/platform/data";

const stateBadge: Record<PlatformPromoRow["state"], { label: string; color: "success" | "warning" | "error" | "light" | "info" }> = {
  EN_COURS: { label: "En cours", color: "success" },
  A_VENIR: { label: "A venir", color: "info" },
  EXPIRE: { label: "Expire", color: "light" },
  EPUISE: { label: "Quota atteint", color: "warning" },
  DESACTIVE: { label: "Desactive", color: "error" },
};

// Dates manipulées dans le fuseau de Kinshasa, comme côté serveur
const TZ = "Africa/Kinshasa";
const toDay = (iso: string | Date) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
const showDay = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { timeZone: TZ });
const today = () => toDay(new Date());
const emptyForm = () => ({ code: "", label: "", reduction: "20", startsAt: today(), endsAt: "", maxUses: "", isPublic: true, plans: [...PLAN_KEYS] });

const STEPS = [
  { title: "Le code", hint: "Le code que les participants saisiront et la reduction accordee." },
  { title: "Validite", hint: "La periode pendant laquelle le code fonctionne et le nombre maximal d'utilisations." },
];

export default function PromosClient({ promos }: { promos: PlatformPromoRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const startEdit = (promo: PlatformPromoRow) => {
    setForm({
      code: promo.code,
      label: promo.label,
      reduction: String(promo.reduction),
      startsAt: toDay(promo.startsAt),
      endsAt: toDay(promo.endsAt),
      maxUses: promo.maxUses === null ? "" : String(promo.maxUses),
      isPublic: promo.isPublic,
      plans: promo.plans.length ? promo.plans : [...PLAN_KEYS],
    });
    setErrors({});
    setMessage("");
    setStep(0);
    setEditingId(promo.id);
    setOpen(true);
  };

  const update = (field: keyof ReturnType<typeof emptyForm>, value: string | boolean | Plan[]) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
  };

  const validateStep = () => {
    const next: Record<string, string> = {};
    if (step === 0) {
      if (!/^[A-Z0-9_-]{3,30}$/.test(form.code)) next.code = "3 a 30 caracteres : lettres, chiffres, - ou _.";
      if (form.label.trim().length < 2) next.label = "Donnez un nom a ce code.";
      const r = Number(form.reduction);
      if (!Number.isFinite(r) || r < 1 || r > 100) next.reduction = "Entre 1 et 100 %.";
      if (!form.plans.length) next.plans = "Choisissez au moins un pack.";
    } else {
      if (!form.startsAt) next.startsAt = "Date de debut obligatoire.";
      if (!form.endsAt) next.endsAt = "Date de fin obligatoire.";
      else if (form.endsAt < form.startsAt) next.endsAt = "La fin doit etre apres le debut.";
      if (form.maxUses && (!Number.isInteger(Number(form.maxUses)) || Number(form.maxUses) < 1)) next.maxUses = "Nombre entier, ou vide pour illimite.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (!validateStep()) return;
    setSaving(true);
    setMessage("");
    const fields = {
      label: form.label,
      reduction: Number(form.reduction),
      startsAt: form.startsAt,
      endsAt: form.endsAt,
      maxUses: form.maxUses ? Number(form.maxUses) : null,
      isPublic: form.isPublic,
      plans: form.plans,
    };
    const res = editingId ? await updatePlatformPromo(editingId, fields) : await createPlatformPromo({ code: form.code, ...fields });
    setSaving(false);
    if (!res.success) {
      setMessage(res.message);
      if (res.errors) {
        setErrors(res.errors);
        if (res.errors.code || res.errors.label || res.errors.reduction || res.errors.plans) setStep(0);
      }
      return;
    }
    setOpen(false);
    router.refresh();
  };

  const toggle = async (promo: PlatformPromoRow, flags: { status?: "ACTIVE" | "INACTIVE"; isPublic?: boolean }) => {
    setBusyId(promo.id);
    await updatePlatformPromoFlags(promo.id, flags);
    router.refresh();
    setBusyId(null);
  };

  const openCreate = () => {
    setForm(emptyForm());
    setErrors({});
    setMessage("");
    setStep(0);
    setEditingId(null);
    setOpen(true);
  };
  const stateTone: Record<PlatformPromoRow["state"], Tone> = { EN_COURS: "success", A_VENIR: "info", EXPIRE: "neutral", EPUISE: "warning", DESACTIVE: "error" };

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        crumbs={[{ label: "Supervision", href: "/platform" }, { label: "Codes promo" }]}
        title="Codes promo"
        subtitle="Réductions sur l'abonnement annuel, par exemple pour une conférence. Un code public s'affiche sur le site."
        actions={
          <button type="button" onClick={openCreate} className={pillButton.primary}>
            <span className={pillButton.primaryIcon}>
              <PlusIcon />
            </span>
            Nouveau code
          </button>
        }
      />

      <Panel index={2} title="Tous les codes" subtitle={`${promos.length} code${promos.length > 1 ? "s" : ""}`}>
        {promos.length === 0 ? (
          <Empty icon={<BoltIcon />} title="Aucun code promo" hint="Créez-en un pour votre prochain événement." />
        ) : (
          <ul className={list.grid}>
            {promos.map((p) => {
              const usage = p.maxUses ? Math.min(100, Math.round((p.uses / p.maxUses) * 100)) : p.uses > 0 ? 100 : 0;
              return (
                <li key={p.id} className={cx(list.card, busyId === p.id && "opacity-50")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="shrink-0 rounded-xl border border-dashed border-brand-300 bg-white px-2.5 py-1 font-mono text-[13px] text-brand-600 dark:border-brand-400/40 dark:bg-white/5 dark:text-brand-300">{p.code}</span>
                      <span className="num text-lg font-light text-gray-900 dark:text-white">-{p.reduction}%</span>
                    </div>
                    <ActionMenu
                      label={`Actions sur ${p.code}`}
                      items={[
                        { label: "Modifier", disabled: busyId === p.id, onClick: () => startEdit(p) },
                        { label: p.status === "ACTIVE" ? "Désactiver" : "Réactiver", disabled: busyId === p.id, danger: p.status === "ACTIVE", onClick: () => toggle(p, { status: p.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" }) },
                        { label: p.isPublic ? "Retirer du site" : "Afficher sur le site", disabled: busyId === p.id, onClick: () => toggle(p, { isPublic: !p.isPublic }) },
                      ]}
                    />
                  </div>
                  <p className={cx(list.sub, "mt-3")}>
                    {p.label}
                    {promoPlansLabel(p.plans) ? ` · ${promoPlansLabel(p.plans)}` : ""}
                    {p.isPublic ? " · public" : ""}
                  </p>
                  <div className="mt-3">
                    <div className="mb-1.5 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                      <span>
                        {p.uses}/{p.maxUses ?? "illimité"} utilisations · {p.signups} inscrit{p.signups > 1 ? "s" : ""}
                      </span>
                    </div>
                    <ProgressLine percent={usage} />
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <StatusPill tone={stateTone[p.state]}>{stateBadge[p.state].label}</StatusPill>
                    <span className={list.meta}>
                      {showDay(p.startsAt)} → {showDay(p.endsAt)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <Drawer loading={saving} isOpen={open} onClose={() => setOpen(false)} title={editingId ? `Modifier le code ${form.code}` : "Nouveau code promo"} description={STEPS[step].hint}>
        <div className="mb-5">
          <div className="mb-2 flex justify-between text-xs font-medium text-gray-500">
            <span>Etape {step + 1} sur {STEPS.length} · {STEPS[step].title}</span>
            <span>{Math.round(((step + 1) / STEPS.length) * 100)}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-gray-100 dark:bg-gray-800">
            <div className="h-1.5 rounded-full bg-brand-500 transition-all" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
          </div>
        </div>

        <div className="space-y-4">
          {step === 0 ? (
            <>
              <div>
                <Label>Code *</Label>
                <Input value={form.code} disabled={Boolean(editingId)} onChange={(e) => update("code", e.target.value.toUpperCase().replace(/\s+/g, ""))} placeholder="CONF-KIN-2026" error={!!errors.code} hint={errors.code || (editingId ? "Le code ne peut pas etre modifie." : undefined)} />
              </div>
              <div>
                <Label>Nom de l&apos;operation *</Label>
                <Input value={form.label} onChange={(e) => update("label", e.target.value)} placeholder="Conference entrepreneurs Kinshasa" error={!!errors.label} hint={errors.label} />
              </div>
              <div>
                <Label>Reduction sur l&apos;abonnement (%) *</Label>
                <Input type="number" min="1" max="100" value={form.reduction} onChange={(e) => update("reduction", e.target.value)} error={!!errors.reduction} hint={errors.reduction || "100 % = exercice offert."} />
              </div>
              <PromoPlansField value={form.plans} onChange={(plans) => update("plans", plans)} error={errors.plans} />
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Label>Debut *</Label>
                  <Input type="date" value={form.startsAt} onChange={(e) => update("startsAt", e.target.value)} error={!!errors.startsAt} hint={errors.startsAt} />
                </div>
                <div>
                  <Label>Fin (incluse) *</Label>
                  <Input type="date" value={form.endsAt} onChange={(e) => update("endsAt", e.target.value)} error={!!errors.endsAt} hint={errors.endsAt} />
                </div>
              </div>
              <div>
                <Label>Nombre maximal d&apos;utilisations</Label>
                <Input type="number" min="1" value={form.maxUses} onChange={(e) => update("maxUses", e.target.value)} placeholder="Illimite" error={!!errors.maxUses} hint={errors.maxUses || "Compte les abonnements payes avec ce code."} />
              </div>
              <label className="flex items-center gap-3 text-sm text-gray-700 dark:text-gray-300">
                <input type="checkbox" checked={form.isPublic} onChange={(e) => update("isPublic", e.target.checked)} className="h-4 w-4 rounded border-gray-300" />
                Afficher ce code sur le site internet pendant sa periode
              </label>
            </>
          )}

          {message && <p className="text-sm text-error-500">{message}</p>}

          <div className="flex justify-between gap-3 pt-2">
            {step > 0 ? (
              <Button variant="outline" onClick={() => setStep(0)}>Precedent</Button>
            ) : (
              <span />
            )}
            {step === 0 ? (
              <Button onClick={() => validateStep() && setStep(1)}>Suivant</Button>
            ) : (
              <Button onClick={submit} loading={saving}>{saving ? "Enregistrement..." : editingId ? "Enregistrer" : "Creer le code"}</Button>
            )}
          </div>
        </div>
      </Drawer>
    </div>
  );
}
