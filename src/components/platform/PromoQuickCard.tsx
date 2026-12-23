"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createPlatformPromo } from "@/actions/platform.actions";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { Drawer } from "@/components/ui/drawer";
import { BoltIcon, PlusIcon } from "@/icons";
import { PLAN_KEYS, type Plan } from "@/lib/payments/plans";
import type { PlatformPromoRow } from "@/lib/platform/data";
import PromoPlansField from "./PromoPlansField";

const stateBadge: Record<PlatformPromoRow["state"], { label: string; color: "success" | "warning" | "error" | "light" | "info" }> = {
  EN_COURS: { label: "En cours", color: "success" },
  A_VENIR: { label: "A venir", color: "info" },
  EXPIRE: { label: "Expire", color: "light" },
  EPUISE: { label: "Quota atteint", color: "warning" },
  DESACTIVE: { label: "Desactive", color: "error" },
};

// Dates manipulées dans le fuseau de Kinshasa, comme côté serveur.
const TZ = "Africa/Kinshasa";
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });
const emptyForm = () => ({ code: "", label: "", reduction: "20", startsAt: today(), endsAt: "", maxUses: "", isPublic: true, plans: [...PLAN_KEYS] });

/**
 * Carte "Codes promo" de la Supervision : liste compacte des codes actifs/récents
 * et création rapide via Drawer, pour ne pas dédier tout un menu à cette fonction ponctuelle.
 * Réutilise l'action serveur createPlatformPromo (@/actions/platform.actions) déjà utilisée par
 * la page complète /platform/promos, toujours accessible par URL directe.
 */
export default function PromoQuickCard({ promos }: { promos: PlatformPromoRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const update = (field: keyof ReturnType<typeof emptyForm>, value: string | boolean | Plan[]) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
  };

  const openCreate = () => {
    setForm(emptyForm());
    setErrors({});
    setMessage("");
    setOpen(true);
  };

  const submit = async () => {
    const next: Record<string, string> = {};
    if (!/^[A-Z0-9_-]{3,30}$/.test(form.code)) next.code = "3 a 30 caracteres : lettres, chiffres, - ou _.";
    if (form.label.trim().length < 2) next.label = "Donnez un nom a ce code.";
    const reduction = Number(form.reduction);
    if (!Number.isFinite(reduction) || reduction < 1 || reduction > 100) next.reduction = "Entre 1 et 100 %.";
    if (!form.startsAt) next.startsAt = "Date de debut obligatoire.";
    if (!form.plans.length) next.plans = "Choisissez au moins un pack.";
    if (!form.endsAt) next.endsAt = "Date de fin obligatoire.";
    else if (form.endsAt < form.startsAt) next.endsAt = "La fin doit etre apres le debut.";
    if (form.maxUses && (!Number.isInteger(Number(form.maxUses)) || Number(form.maxUses) < 1)) {
      next.maxUses = "Nombre entier, ou vide pour illimite.";
    }
    if (Object.keys(next).length) {
      setErrors(next);
      return;
    }

    setSaving(true);
    setMessage("");
    const res = await createPlatformPromo({
      code: form.code,
      label: form.label,
      reduction,
      startsAt: form.startsAt,
      endsAt: form.endsAt,
      maxUses: form.maxUses ? Number(form.maxUses) : null,
      isPublic: form.isPublic,
      plans: form.plans,
    });
    setSaving(false);
    if (!res.success) {
      setMessage(res.message);
      if (res.errors) setErrors(res.errors);
      return;
    }
    setOpen(false);
    router.refresh();
  };

  return (
    <div className="platform-rise flex h-full flex-col rounded-[26px] bg-white p-5 shadow-[0_1px_2px_rgba(16,43,80,0.04),0_8px_24px_-12px_rgba(16,43,80,0.08)] dark:bg-white/[0.04] dark:shadow-none sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-normal text-gray-900 dark:text-white">Codes promo</h2>
          <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">Réductions sur l&apos;abonnement annuel</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          aria-label="Nouveau code promo"
          title="Nouveau code promo"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white shadow-[0_8px_18px_-8px_rgba(18,74,153,0.7)] transition hover:scale-105 hover:bg-brand-600 [&_svg]:h-4 [&_svg]:w-4"
        >
          <PlusIcon />
        </button>
      </div>

      <div className="mt-4 flex-1 space-y-2.5">
        {promos.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-2xl bg-gray-50 px-4 py-8 text-center dark:bg-white/[0.03]">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-brand-500 shadow-sm dark:bg-white/10 [&_svg]:h-5 [&_svg]:w-5">
              <BoltIcon />
            </span>
            <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">Aucun code promo pour le moment.</p>
          </div>
        )}
        {promos.slice(0, 4).map((p) => {
          const usage = p.maxUses ? Math.min(100, Math.round((p.uses / p.maxUses) * 100)) : null;
          return (
            <div key={p.id} className="rounded-2xl bg-gray-50 p-3.5 transition hover:bg-brand-25 dark:bg-white/[0.03] dark:hover:bg-white/[0.05]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="shrink-0 rounded-xl border border-dashed border-brand-300 bg-white px-2.5 py-1 font-mono text-[13px] text-brand-600 dark:border-brand-400/40 dark:bg-white/5 dark:text-brand-300">
                    {p.code}
                  </span>
                  <span className="num text-lg font-light text-gray-900 dark:text-white">-{p.reduction}%</span>
                </div>
                <Badge size="sm" color={stateBadge[p.state].color}>
                  {stateBadge[p.state].label}
                </Badge>
              </div>
              <div className="mt-2.5 flex items-center gap-3">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white dark:bg-white/10">
                  <div className="h-full rounded-full bg-brand-500 dark:bg-brand-400" style={{ width: `${usage ?? (p.uses > 0 ? 100 : 0)}%` }} />
                </div>
                <span className="shrink-0 text-xs text-gray-500 dark:text-gray-400">
                  {p.uses}/{p.maxUses ?? "illimité"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <Drawer
        isOpen={open}
        onClose={() => setOpen(false)}
        loading={saving}
        title="Nouveau code promo"
        description="Reduction ponctuelle sur l'abonnement annuel, par exemple pour une conference."
      >
        <div className="space-y-4">
          <div>
            <Label>Code *</Label>
            <Input
              value={form.code}
              onChange={(e) => update("code", e.target.value.toUpperCase().replace(/\s+/g, ""))}
              placeholder="CONF-KIN-2026"
              error={!!errors.code}
              hint={errors.code}
            />
          </div>
          <div>
            <Label>Nom de l&apos;operation *</Label>
            <Input
              value={form.label}
              onChange={(e) => update("label", e.target.value)}
              placeholder="Conference entrepreneurs Kinshasa"
              error={!!errors.label}
              hint={errors.label}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Reduction (%) *</Label>
              <Input
                type="number"
                min="1"
                max="100"
                value={form.reduction}
                onChange={(e) => update("reduction", e.target.value)}
                error={!!errors.reduction}
                hint={errors.reduction}
              />
            </div>
            <div>
              <Label>Utilisations max</Label>
              <Input
                type="number"
                min="1"
                value={form.maxUses}
                onChange={(e) => update("maxUses", e.target.value)}
                placeholder="Illimite"
                error={!!errors.maxUses}
                hint={errors.maxUses}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Debut *</Label>
              <Input
                type="date"
                value={form.startsAt}
                onChange={(e) => update("startsAt", e.target.value)}
                error={!!errors.startsAt}
                hint={errors.startsAt}
              />
            </div>
            <div>
              <Label>Fin (incluse) *</Label>
              <Input
                type="date"
                value={form.endsAt}
                onChange={(e) => update("endsAt", e.target.value)}
                error={!!errors.endsAt}
                hint={errors.endsAt}
              />
            </div>
          </div>
          <PromoPlansField value={form.plans} onChange={(plans) => update("plans", plans)} error={errors.plans} />
          <label className="flex items-center gap-3 text-sm text-gray-700 dark:text-gray-300">
            <input
              type="checkbox"
              checked={form.isPublic}
              onChange={(e) => update("isPublic", e.target.checked)}
              className="h-4 w-4 rounded border-gray-300"
            />
            Afficher ce code sur le site internet pendant sa periode
          </label>

          {message && <p className="text-sm text-error-500">{message}</p>}

          <div className="flex justify-end gap-3 pt-2">
            <Button onClick={submit} loading={saving}>
              {saving ? "Enregistrement..." : "Creer le code"}
            </Button>
          </div>
        </div>
      </Drawer>
    </div>
  );
}
