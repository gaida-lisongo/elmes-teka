"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { createProduct } from "@/actions/products.actions";
import { createSalerWithUser } from "@/actions/agents.actions";
import { Avatar, cx, pillButton } from "@/components/console/ui";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import type { TenantActivity } from "@/lib/tenant/activity";
import { ArrowRightIcon, BoxCubeIcon, CheckLineIcon, GridIcon, PlusIcon, TaskIcon } from "@/icons";

export interface OnbProduct { id: string; designation: string; categorie: string }
export interface OnbAgent { id: string; pseudo: string }

const btnPrimary = cx(pillButton.primary, "justify-center pl-5 disabled:cursor-not-allowed");
const btnGhost = cx(pillButton.ghost, "justify-center disabled:opacity-50");
const btnAdd =
  "inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand-50 px-5 text-sm font-medium text-brand-600 transition hover:bg-brand-100 disabled:opacity-50 dark:bg-brand-400/15 dark:text-brand-200 dark:hover:bg-brand-400/25 sm:w-auto";

/** Résumé d'erreur : reçoit le focus à l'apparition pour que le clavier et les lecteurs d'écran le trouvent. */
export function ErrorNote({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (text) ref.current?.focus();
  }, [text]);
  if (!text) return null;
  return (
    <p
      ref={ref}
      tabIndex={-1}
      role="alert"
      className="mt-4 rounded-lg bg-error-50 px-3 py-2 text-body text-error-600 outline-none dark:bg-error-500/10 dark:text-error-400"
    >
      {text}
    </p>
  );
}

function FieldError({ text }: { text?: string }) {
  if (!text) return null;
  return <p className="mt-1 text-body text-error-600 dark:text-error-400">{text}</p>;
}

type FieldErrors = Record<string, string>;

function StepShell({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div>
      <h2 data-step-title tabIndex={-1} className="text-[22px] font-light leading-tight text-gray-900 outline-none dark:text-white">{title}</h2>
      <p className="mb-5 mt-1 max-w-2xl text-sm text-gray-500 dark:text-gray-400">{hint}</p>
      {children}
    </div>
  );
}

function AddedList({ items }: { items: { id: string; label: string; sub?: string }[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
      {items.map((it) => (
        <li key={it.id} className="flex items-center gap-3 rounded-[18px] bg-gray-50 p-2.5 pr-4 dark:bg-white/[0.04]">
          <Avatar name={it.label} size="sm" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm text-gray-900 dark:text-white">{it.label}</span>
            {it.sub && <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{it.sub}</span>}
          </span>
          <CheckLineIcon aria-hidden="true" className="h-4 w-4 shrink-0 text-success-500" />
        </li>
      ))}
    </ul>
  );
}

function Nav({ onBack, onNext, nextLabel, nextDisabled, busy }: { onBack: () => void; onNext: () => void; nextLabel: string; nextDisabled?: boolean; busy?: boolean }) {
  return (
    <div className="mt-6 flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 dark:border-white/[0.06] sm:flex-row sm:justify-between">
      <button type="button" onClick={onBack} disabled={busy} className={btnGhost}>Retour</button>
      <button type="button" onClick={onNext} disabled={nextDisabled || busy} className={btnPrimary}>
        {nextLabel} <ArrowRightIcon aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  );
}

const selectClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base text-gray-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-gray-700 dark:bg-gray-900 dark:text-white";

function submitWith(fn: () => void) {
  return (e: FormEvent) => {
    e.preventDefault();
    fn();
  };
}

/* ───── Étape 1 : activité ───── */
const ACTIVITY_OPTIONS = [
  { value: "COMMERCE" as const, label: "Commerce", desc: "Vous achetez et revendez des marchandises.", Icon: BoxCubeIcon },
  { value: "SERVICE" as const, label: "Service", desc: "Vous proposez des prestations ou des conseils.", Icon: TaskIcon },
  { value: "MIXTE" as const, label: "Mixte", desc: "Vous faites les deux.", Icon: GridIcon },
];

export function StepActivity({ value, onChange, onNext, loading, error }: { value: TenantActivity | ""; onChange: (v: TenantActivity) => void; onNext: () => void; loading: boolean; error: string }) {
  return (
    <StepShell title="Que fait votre commerce ?" hint="Choisissez la réponse la plus proche de votre activité.">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {ACTIVITY_OPTIONS.map(({ value: v, label, desc, Icon }) => {
          const selected = value === v;
          return (
            <button
              key={v}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(v)}
              className={cx(
                "flex items-center gap-3 rounded-[20px] p-4 text-left transition md:flex-col md:items-start",
                selected ? "bg-brand-25 ring-2 ring-inset ring-brand-500 dark:bg-brand-400/15 dark:ring-brand-400" : "bg-gray-50 hover:bg-brand-25 dark:bg-white/[0.04] dark:hover:bg-white/[0.07]"
              )}
            >
              <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-full [&_svg]:h-5 [&_svg]:w-5", selected ? "bg-brand-500 text-white" : "bg-white text-brand-500 dark:bg-white/10 dark:text-brand-300")}>
                <Icon aria-hidden="true" />
              </span>
              <span>
                <span className="block text-[15px] text-gray-900 dark:text-white">{label}</span>
                <span className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">{desc}</span>
              </span>
            </button>
          );
        })}
      </div>
      <ErrorNote text={error} />
      <div className="mt-6 flex flex-col gap-3 border-t border-gray-100 pt-5 dark:border-white/[0.06] sm:flex-row sm:items-center sm:justify-end">
        {!value && <p className="text-sm text-gray-500 dark:text-gray-400">Choisissez une activité pour continuer.</p>}
        <button type="button" onClick={onNext} disabled={!value || loading} className={btnPrimary}>
          {loading ? "Enregistrement…" : "Continuer"} {!loading && <ArrowRightIcon aria-hidden="true" className="h-4 w-4" />}
        </button>
      </div>
    </StepShell>
  );
}

/* ───── Étape 2 : articles ───── */
export function StepProducts({ products, onAdded, onNext, onBack }: { products: OnbProduct[]; onAdded: (p: OnbProduct) => void; onNext: () => void; onBack: () => void }) {
  const [designation, setDesignation] = useState("");
  const [categorie, setCategorie] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<"USD" | "CDF">("USD");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [busy, start] = useTransition();

  const add = () => {
    const price = Number(amount.replace(",", "."));
    const e: FieldErrors = {};
    if (designation.trim().length < 2) e.designation = "Saisissez le nom de l'article.";
    if (categorie.trim().length < 2) e.categorie = "Saisissez une catégorie, par exemple Boissons.";
    if (!Number.isFinite(price) || price <= 0) e.price = "Le prix de vente doit être supérieur à 0.";
    setErrors(e);
    setError("");
    if (Object.keys(e).length) return;
    start(async () => {
      const res = await createProduct({ designation, categorie, price: [{ amount: price, currency }], status: "ACTIVE" });
      if (!res.success || !res.data) return setError(res.message);
      onAdded({ id: res.data.id, designation: designation.trim(), categorie: categorie.trim() });
      setDesignation("");
      setAmount("");
    });
  };

  return (
    <StepShell title="Ajoutez vos articles" hint="Ajoutez au moins un article avec son prix de vente. Vous ajouterez les autres plus tard.">
      <AddedList items={products.map((p) => ({ id: p.id, label: p.designation, sub: p.categorie }))} />
      <form onSubmit={submitWith(add)} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="onb-prod-name">Nom de l&apos;article</Label>
          <Input id="onb-prod-name" value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="Ex. Sucre 1 kg" error={Boolean(errors.designation)} />
          <FieldError text={errors.designation} />
        </div>
        <div>
          <Label htmlFor="onb-prod-cat">Catégorie</Label>
          <Input id="onb-prod-cat" value={categorie} onChange={(e) => setCategorie(e.target.value)} placeholder="Ex. Alimentation" error={Boolean(errors.categorie)} />
          <FieldError text={errors.categorie} />
        </div>
        <div className="grid grid-cols-[1fr_6.5rem] content-start gap-x-3 sm:col-span-2 sm:max-w-sm">
          <div>
            <Label htmlFor="onb-prod-price">Prix de vente</Label>
            <Input id="onb-prod-price" type="number" min="0" step={0.01} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" error={Boolean(errors.price)} />
          </div>
          <div>
            <Label htmlFor="onb-prod-cur">Devise</Label>
            <select id="onb-prod-cur" value={currency} onChange={(e) => setCurrency(e.target.value === "CDF" ? "CDF" : "USD")} className={selectClass}>
              <option value="USD">USD</option>
              <option value="CDF">CDF</option>
            </select>
          </div>
          <div className="col-span-2"><FieldError text={errors.price} /></div>
        </div>
        <div className="sm:col-span-2">
        <button type="submit" disabled={busy} className={btnAdd}>
          <PlusIcon className="h-4 w-4" /> {busy ? "Ajout en cours…" : "Ajouter l'article"}
        </button>
        </div>
      </form>
      <ErrorNote text={error} />
      <Nav onBack={onBack} onNext={onNext} nextLabel="Continuer" nextDisabled={products.length === 0} busy={busy} />
      {products.length === 0 && <p className="mt-3 text-body text-gray-500">Ajoutez au moins un article pour continuer.</p>}
    </StepShell>
  );
}

/* ───── Étape 3 : vendeurs (facultatif) ───── */
export function StepAgents({ agents, onAdded, onNext, onBack }: { agents: OnbAgent[]; onAdded: (a: OnbAgent) => void; onNext: () => void; onBack: () => void }) {
  const [form, setForm] = useState({ pseudo: "", telephone: "", email: "", password: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const add = () => {
    const f = form;
    const e: FieldErrors = {};
    if (f.pseudo.trim().length < 2) e.pseudo = "Saisissez le nom du vendeur (2 caractères minimum).";
    if (f.telephone.trim().length < 8) e.telephone = "Saisissez un numéro valide, par exemple +243 81 234 5678.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) e.email = "Saisissez une adresse e-mail valide.";
    if (f.password.length < 8 || !/[A-Z]/.test(f.password) || !/[a-z]/.test(f.password) || !/\d/.test(f.password))
      e.password = "Au moins 8 caractères, avec une majuscule, une minuscule et un chiffre.";
    setErrors(e);
    setError("");
    if (Object.keys(e).length) return;
    start(async () => {
      const res = await createSalerWithUser(f);
      if (!res.success || !res.data) return setError(res.message);
      onAdded({ id: res.data.salerId, pseudo: f.pseudo.trim() });
      setForm({ pseudo: "", telephone: "", email: "", password: "" });
    });
  };

  return (
    <StepShell title="Invitez vos vendeurs" hint="Facultatif. Chaque vendeur se connecte avec son propre compte pour enregistrer les ventes. Vous le placerez dans une boutique après le choix du plan.">
      <AddedList items={agents.map((a) => ({ id: a.id, label: a.pseudo, }))} />
      <form onSubmit={submitWith(add)} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="onb-ag-name">Nom du vendeur</Label>
          <Input id="onb-ag-name" value={form.pseudo} onChange={set("pseudo")} placeholder="Ex. Jean Mbala" error={Boolean(errors.pseudo)} />
          <FieldError text={errors.pseudo} />
        </div>
        <div>
          <Label htmlFor="onb-ag-tel">Téléphone</Label>
          <Input id="onb-ag-tel" type="tel" value={form.telephone} onChange={set("telephone")} placeholder="+243 81 234 5678" autoComplete="off" error={Boolean(errors.telephone)} />
          <FieldError text={errors.telephone} />
        </div>
        <div>
          <Label htmlFor="onb-ag-mail">E-mail de connexion</Label>
          <Input id="onb-ag-mail" type="email" value={form.email} onChange={set("email")} placeholder="vendeur@exemple.com" autoComplete="off" error={Boolean(errors.email)} />
          <FieldError text={errors.email} />
        </div>
        <div>
          <Label htmlFor="onb-ag-pass">Mot de passe</Label>
          <Input id="onb-ag-pass" type="password" value={form.password} onChange={set("password")} hint={errors.password ? undefined : "8 caractères minimum, avec une majuscule, une minuscule et un chiffre."} autoComplete="new-password" error={Boolean(errors.password)} />
          <FieldError text={errors.password} />
        </div>
        <div className="sm:col-span-2">
        <button type="submit" disabled={busy} className={btnAdd}>
          <PlusIcon className="h-4 w-4" /> {busy ? "Création en cours…" : "Créer le compte du vendeur"}
        </button>
        </div>
      </form>
      <ErrorNote text={error} />
      <Nav onBack={onBack} onNext={onNext} nextLabel={agents.length > 0 ? "Continuer" : "Passer cette étape"} busy={busy} />
    </StepShell>
  );
}

/* ───── Étape 4 : le plan ───── */
export function StepPlan({ startingPriceUsd, onFinish, onBack, busy, error }: { startingPriceUsd: number; onFinish: (destination: "/annees" | "/dashboard") => void; onBack: () => void; busy: boolean; error: string }) {
  return (
    <StepShell title="Choisissez votre plan" hint="Le plan ouvre votre exercice, c'est-à-dire la période pendant laquelle vous suivez vos ventes et vos dépenses.">
      <div className="rounded-[20px] bg-brand-25 p-5 ring-1 ring-inset ring-brand-100 dark:bg-brand-500/10 dark:ring-brand-400/20">
        <p className="text-sm text-gray-500 dark:text-gray-400">À partir de</p>
        <p className="num mt-1 text-[34px] font-light leading-none text-gray-900 dark:text-white">
          {startingPriceUsd} <span className="text-sm font-normal text-gray-500 dark:text-gray-400">USD par an</span>
        </p>
        <p className="mt-3 max-w-xl text-sm text-gray-600 dark:text-gray-300">
          Vos boutiques, votre stock, vos ventes, vos clients et vos bilans s&apos;ouvrent après le paiement. Vos articles et vos vendeurs sont conservés.
        </p>
      </div>
      <ErrorNote text={error} />
      <div className="mt-6 flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 dark:border-white/[0.06] sm:flex-row sm:items-center">
        <button type="button" onClick={onBack} disabled={busy} className={btnGhost}>Retour</button>
        <button type="button" onClick={() => onFinish("/dashboard")} disabled={busy} className={cx(btnGhost, "sm:ml-auto")}>Aller au tableau de bord</button>
        <button type="button" onClick={() => onFinish("/annees")} disabled={busy} className={btnPrimary}>
          {busy ? "Un instant…" : "Voir les plans"} {!busy && <ArrowRightIcon aria-hidden="true" className="h-4 w-4" />}
        </button>
      </div>
    </StepShell>
  );
}
