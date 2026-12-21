"use client";

import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Select from "@/components/form/Select";
import { cx } from "@/components/console/ui";

/* Éléments de formulaire des Drawers « Ajouter » et « Modifier un article ». */

export type PriceLine = { amount: number; currency: string };

export type ProductFormData = {
  designation: string;
  categorie: string;
  code: string;
  price: PriceLine[];
  /** Coût d'achat unitaire (facultatif). */
  purchasePrice: PriceLine[];
  photos: Array<{ title: string; url: string }>;
  description: Array<{ title: string; content: string }>;
};

/** Vérifie les prix côté client avec les mêmes règles que l'action serveur. */
export function validatePrices(prices: PriceLine[]): string {
  if (prices.length === 0) return "Ajoutez au moins un prix.";
  if (prices.some((p) => !Number.isFinite(p.amount) || p.amount <= 0)) return "Le prix doit être supérieur à 0.";
  return "";
}

/** Avertissement (jamais un refus) si le prix d'achat dépasse le prix de vente dans la même devise. */
export function purchaseWarning(price: PriceLine[], purchase: PriceLine[]): string {
  const p = purchase[0];
  if (!p || !(p.amount > 0)) return "";
  const sale = price.find((s) => s.currency === p.currency);
  if (sale && sale.amount > 0 && p.amount > sale.amount) {
    return "Le prix d'achat dépasse le prix de vente : vous vendriez à perte. Vérifiez les montants.";
  }
  return "";
}

/** Prix d'achat unitaire : une ligne facultative (montant et devise). */
export function PurchasePriceField({
  price,
  purchase,
  onChange,
  error,
  idPrefix,
}: {
  price: PriceLine[];
  purchase: PriceLine[];
  onChange: (purchase: PriceLine[]) => void;
  error?: string;
  idPrefix: string;
}) {
  const line = purchase[0] ?? { amount: 0, currency: price[0]?.currency ?? "USD" };
  const warning = purchaseWarning(price, purchase);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-3">
        <div className="min-w-0 flex-1">
          <Label htmlFor={`${idPrefix}-achat`}>Prix d&apos;achat (facultatif, sert au dossier de financement)</Label>
          <Input
            id={`${idPrefix}-achat`}
            type="number"
            min="0"
            step={0.01}
            value={line.amount || ""}
            placeholder="0"
            error={!!error}
            onChange={(e) => onChange([{ ...line, amount: Number(e.target.value) }])}
          />
        </div>
        <div className="w-28">
          <Label htmlFor={`${idPrefix}-achat-devise`}>Devise</Label>
          <Select
            id={`${idPrefix}-achat-devise`}
            options={[
              { value: "USD", label: "USD" },
              { value: "CDF", label: "CDF" },
            ]}
            defaultValue={line.currency}
            onChange={(value) => onChange([{ ...line, currency: value }])}
          />
        </div>
      </div>
      <p className="text-xs text-gray-500 dark:text-gray-400">Ce que coûte une unité à l&apos;achat. Les institutions financières s&apos;en servent pour calculer votre marge réelle.</p>
      {warning && (
        <p role="status" className="text-sm text-warning-600 dark:text-warning-400">
          {warning}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-error-600 dark:text-error-500">
          {error}
        </p>
      )}
    </div>
  );
}

export const btn = {
  primary:
    "inline-flex h-11 items-center justify-center rounded-full bg-brand-500 px-5 text-sm font-medium text-white shadow-[0_8px_20px_-8px_rgba(18,74,153,0.6)] transition hover:bg-brand-600 disabled:opacity-50",
  ghost:
    "inline-flex h-11 items-center justify-center rounded-full bg-white px-5 text-sm text-gray-700 ring-1 ring-gray-200 transition hover:bg-gray-50 dark:bg-white/[0.05] dark:text-gray-200 dark:ring-white/10 dark:hover:bg-white/[0.08]",
};

export const textareaClass =
  "w-full rounded-2xl border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

export function StepHeader({ step, total, title, hint }: { step: number; total: number; title: string; hint: string }) {
  return (
    <div>
      <p className="text-xs text-gray-500 dark:text-gray-400">
        Étape {step} sur {total}
      </p>
      <div className="mt-2 flex gap-1.5" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={cx("h-1.5 flex-1 rounded-full", i < step ? "bg-brand-500 dark:bg-brand-400" : "bg-gray-200 dark:bg-white/10")} />
        ))}
      </div>
      <h3 className="mt-4 text-[17px] font-normal text-gray-900 dark:text-white">{title}</h3>
      <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{hint}</p>
    </div>
  );
}

/** Lignes de prix : montant et devise, avec libellés associés. */
export function PriceFields({
  prices,
  onChange,
  error,
  idPrefix,
}: {
  prices: PriceLine[];
  onChange: (prices: PriceLine[]) => void;
  error?: string;
  idPrefix: string;
}) {
  return (
    <div className="space-y-3">
      {prices.map((p, i) => (
        <div key={i} className="flex flex-wrap gap-3">
          <div className="min-w-0 flex-1">
            <Label htmlFor={`${idPrefix}-montant-${i}`}>Prix *</Label>
            <Input
              id={`${idPrefix}-montant-${i}`}
              type="number"
              min="0"
              step={0.01}
              value={p.amount || ""}
              placeholder="0"
              required
              error={!!error}
              onChange={(e) => {
                const next = [...prices];
                next[i] = { ...next[i], amount: Number(e.target.value) };
                onChange(next);
              }}
            />
          </div>
          <div className="w-28">
            <Label htmlFor={`${idPrefix}-devise-${i}`}>Devise</Label>
            <Select
              id={`${idPrefix}-devise-${i}`}
              options={[
                { value: "USD", label: "USD" },
                { value: "CDF", label: "CDF" },
              ]}
              defaultValue={p.currency}
              onChange={(value) => {
                const next = [...prices];
                next[i] = { ...next[i], currency: value };
                onChange(next);
              }}
            />
          </div>
        </div>
      ))}
      {error && (
        <p role="alert" className="text-sm text-error-600 dark:text-error-500">
          {error}
        </p>
      )}
    </div>
  );
}
