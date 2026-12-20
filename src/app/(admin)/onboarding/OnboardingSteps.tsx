"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { createProduct } from "@/actions/products.actions";
import { createSalerWithUser } from "@/actions/agents.actions";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { ArrowRightIcon, CheckLineIcon, PlusIcon } from "@/icons";

export interface OnbProduct { id: string; designation: string; categorie: string }
export interface OnbAgent { id: string; pseudo: string }

const btnPrimary =
  "min-h-12 flex-1 rounded-xl bg-brand-500 py-2.5 text-body font-semibold text-white hover:bg-brand-600 disabled:opacity-50";
const btnGhost =
  "min-h-12 rounded-xl border border-gray-200 px-5 py-2.5 text-body font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 disabled:opacity-50";
const btnAdd =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-brand-500 px-4 py-2.5 text-body font-semibold text-brand-500 hover:bg-brand-50 dark:hover:bg-brand-500/10 disabled:opacity-50";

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
      <h2 data-step-title tabIndex={-1} className="mb-1 text-section font-bold text-gray-800 outline-none dark:text-white">{title}</h2>
      <p className="mb-6 text-body text-gray-500">{hint}</p>
      {children}
    </div>
  );
}

function AddedList({ items }: { items: { id: string; label: string; sub?: string }[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="mb-4 space-y-2">
      {items.map((it) => (
        <li key={it.id} className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2.5 dark:border-gray-700">
          <CheckLineIcon className="h-4 w-4 shrink-0 text-success-500" />
          <span className="min-w-0 flex-1 truncate text-body font-medium text-gray-800 dark:text-white">{it.label}</span>
          {it.sub && <span className="shrink-0 text-body text-gray-500">{it.sub}</span>}
        </li>
      ))}
    </ul>
  );
}

function Nav({ onBack, onNext, nextLabel, nextDisabled, busy }: { onBack: () => void; onNext: () => void; nextLabel: string; nextDisabled?: boolean; busy?: boolean }) {
  return (
    <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row">
      <button type="button" onClick={onBack} disabled={busy} className={btnGhost}>Retour</button>
      <button type="button" onClick={onNext} disabled={nextDisabled || busy} className={btnPrimary}>{nextLabel}</button>
    </div>
  );
}

const selectClass =
  "min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base text-gray-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-gray-700 dark:bg-gray-900 dark:text-white";

function submitWith(fn: () => void) {
  return (e: FormEvent) => {
    e.preventDefault();
    fn();
  };
}

/* ───── Étape 3 : articles ───── */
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
    <StepShell title="Vos articles" hint="Ajoutez les marchandises que vous vendez. Vous en ajouterez d'autres plus tard.">
      <AddedList items={products.map((p) => ({ id: p.id, label: p.designation, sub: p.categorie }))} />
      <form onSubmit={submitWith(add)} noValidate className="space-y-4">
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
        <div className="grid grid-cols-[1fr_6.5rem] gap-3">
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
          <div className="col-span-2 -mt-3"><FieldError text={errors.price} /></div>
        </div>
        <button type="submit" disabled={busy} className={btnAdd}>
          <PlusIcon className="h-4 w-4" /> {busy ? "Ajout en cours…" : "Ajouter l'article"}
        </button>
      </form>
      <ErrorNote text={error} />
      <Nav onBack={onBack} onNext={onNext} nextLabel="Continuer" nextDisabled={products.length === 0} busy={busy} />
      {products.length === 0 && <p className="mt-3 text-body text-gray-500">Ajoutez au moins un article pour continuer.</p>}
    </StepShell>
  );
}

/* ───── Étape 4 : personnel (facultatif) ───── */
export function StepAgents({ agents, onAdded, onNext, onBack }: { agents: OnbAgent[]; onAdded: (a: OnbAgent) => void; onNext: () => void; onBack: () => void }) {
  const [form, setForm] = useState({ pseudo: "", telephone: "", email: "", password: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const add = () => {
    const f = form;
    const e: FieldErrors = {};
    if (f.pseudo.trim().length < 2) e.pseudo = "Saisissez le nom de l'agent (2 caractères minimum).";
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
    <StepShell title="Vos agents" hint="Facultatif. Créez les comptes de vos vendeurs maintenant. Vous les affecterez à une boutique une fois votre plan choisi.">
      <AddedList items={agents.map((a) => ({ id: a.id, label: a.pseudo, }))} />
      <form onSubmit={submitWith(add)} noValidate className="space-y-4">
        <div>
          <Label htmlFor="onb-ag-name">Nom de l&apos;agent</Label>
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
          <Input id="onb-ag-mail" type="email" value={form.email} onChange={set("email")} placeholder="agent@exemple.com" autoComplete="off" error={Boolean(errors.email)} />
          <FieldError text={errors.email} />
        </div>
        <div>
          <Label htmlFor="onb-ag-pass">Mot de passe</Label>
          <Input id="onb-ag-pass" type="password" value={form.password} onChange={set("password")} hint={errors.password ? undefined : "8 caractères minimum, avec une majuscule, une minuscule et un chiffre."} autoComplete="new-password" error={Boolean(errors.password)} />
          <FieldError text={errors.password} />
        </div>
        <button type="submit" disabled={busy} className={btnAdd}>
          <PlusIcon className="h-4 w-4" /> {busy ? "Création en cours…" : "Créer l'agent"}
        </button>
      </form>
      <ErrorNote text={error} />
      <Nav onBack={onBack} onNext={onNext} nextLabel={agents.length > 0 ? "Continuer" : "Passer cette étape"} busy={busy} />
    </StepShell>
  );
}

/* ───── Étape 5 : terminé ───── */
export function StepDone({ products, agents, onFinish, onBack, busy, error }: { products: number; agents: number; onFinish: (destination: "/annees" | "/dashboard") => void; onBack: () => void; busy: boolean; error: string }) {
  const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;
  return (
    <StepShell title="Dernière étape : choisissez votre plan" hint={`Vous avez ajouté ${plural(products, "article", "articles")} et ${plural(agents, "agent", "agents")}.`}>
      <p className="rounded-xl bg-brand-50 px-4 py-3 text-body text-gray-700 dark:bg-brand-500/10 dark:text-gray-300">
        Vos boutiques, votre stock, vos ventes, vos clients et vos bilans s&apos;ouvrent avec un plan. Choisissez-le maintenant pour commencer à vendre.
      </p>
      <ErrorNote text={error} />
      <div className="mt-8 flex flex-col gap-3">
        <button type="button" onClick={() => onFinish("/annees")} disabled={busy} className={`${btnPrimary} inline-flex w-full flex-none items-center justify-center gap-2`}>
          {busy ? "Un instant…" : "Choisir mon plan"} {!busy && <ArrowRightIcon className="h-4 w-4" />}
        </button>
        <button type="button" onClick={() => onFinish("/dashboard")} disabled={busy} className={`${btnGhost} w-full`}>Aller au tableau de bord</button>
        <button type="button" onClick={onBack} disabled={busy} className="min-h-11 text-body font-medium text-gray-500 hover:text-gray-700 disabled:opacity-50 dark:hover:text-gray-300">Retour</button>
      </div>
    </StepShell>
  );
}
