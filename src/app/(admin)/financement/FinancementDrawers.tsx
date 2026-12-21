"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Drawer } from "@/components/ui/drawer";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { cx, pillButton, ProgressLine } from "@/components/console/ui";
import { PlusIcon, TrashBinIcon } from "@/icons";
import { saveHousehold } from "@/actions/household.actions";
import {
  HOUSEHOLD_CHARGE_KEYS,
  HOUSEHOLD_CHARGE_LABELS,
  INCOME_FREQUENCY_LABELS,
  type HouseholdChargeKey,
  type HouseholdData,
  type IncomeFrequency,
} from "@/lib/credit/household";

const selectCls =
  "h-11 w-full appearance-none rounded-lg border border-gray-300 bg-white px-3.5 text-sm text-gray-800 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-400 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const ghost =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm text-gray-700 ring-1 ring-gray-200 transition hover:bg-gray-50 disabled:opacity-40 dark:bg-white/[0.05] dark:text-gray-200 dark:ring-white/10";

const num = (v: string): number => (v === "" ? 0 : Number(v));

/* ── Ménage : dépenses du foyer, puis autres revenus et personnes à charge ── */

type IncomeDraft = { label: string; amount: number; frequency: IncomeFrequency };

export function HouseholdDrawer({ isOpen, onClose, household }: { isOpen: boolean; onClose: () => void; household: HouseholdData }) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [currency, setCurrency] = useState<"USD" | "CDF">(household.currency);
  const [charges, setCharges] = useState<Partial<Record<HouseholdChargeKey, number>>>(household.charges);
  const [incomes, setIncomes] = useState<IncomeDraft[]>(household.otherIncomes);
  const [dependants, setDependants] = useState(household.dependants);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const monthlyTotal = HOUSEHOLD_CHARGE_KEYS.reduce((s, k) => s + (charges[k] ?? 0), 0);

  const submit = async () => {
    const bad = incomes.find((i) => i.amount > 0 && i.label.trim().length < 2);
    if (bad) {
      setError("Indiquez la provenance de chaque revenu (par exemple « Salaire du conjoint »).");
      return;
    }
    setSaving(true);
    setError("");
    const full = Object.fromEntries(HOUSEHOLD_CHARGE_KEYS.map((k) => [k, charges[k] ?? 0]));
    const r = await saveHousehold({ currency, charges: full, otherIncomes: incomes, dependants });
    setSaving(false);
    if (!r.success) {
      setError(r.message);
      return;
    }
    onClose();
    router.refresh();
  };

  return (
    <Drawer isOpen={isOpen} onClose={onClose} loading={saving} title="Dépenses et revenus du ménage" description="Ces informations restent privées : elles ne servent qu'à calculer votre dossier de financement.">
      <div className="space-y-5">
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400">Étape {step} sur 2</p>
          <div className="mt-2">
            <ProgressLine percent={step === 1 ? 50 : 100} />
          </div>
          <h3 className="mt-4 text-[17px] font-normal text-gray-900 dark:text-white">{step === 1 ? "Dépenses du foyer" : "Autres revenus et personnes à charge"}</h3>
          <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
            {step === 1 ? "Ce que votre foyer dépense chaque mois, en moyenne. Laissez vide ce qui ne vous concerne pas." : "Facultatif, mais cela change la capacité de remboursement."}
          </p>
        </div>

        {step === 1 ? (
          <>
            <div>
              <p id="hh-currency" className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">Devise de ces montants</p>
              <div role="radiogroup" aria-labelledby="hh-currency" className="inline-flex gap-1 rounded-full bg-gray-100 p-1 dark:bg-white/[0.05]">
                {(["USD", "CDF"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={currency === c}
                    onClick={() => setCurrency(c)}
                    className={cx("h-10 min-w-20 rounded-full px-5 text-sm transition", currency === c ? "bg-brand-500 text-white shadow-sm" : "text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white")}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {HOUSEHOLD_CHARGE_KEYS.map((k) => (
                <div key={k}>
                  <Label htmlFor={`hh-${k}`}>{`${HOUSEHOLD_CHARGE_LABELS[k].label} (${currency} / mois)`}</Label>
                  <Input id={`hh-${k}`} type="number" min="0" placeholder="0" value={charges[k] || ""} onChange={(e) => setCharges({ ...charges, [k]: num(e.target.value) })} />
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{HOUSEHOLD_CHARGE_LABELS[k].hint}</p>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-brand-25 p-4 dark:bg-white/[0.04]">
              <span className="text-sm text-gray-600 dark:text-gray-300">Total mensuel déclaré</span>
              <span className="num text-xl font-light text-gray-900 dark:text-white">{`${monthlyTotal.toLocaleString("fr-FR")} ${currency}`}</span>
            </div>
            <button type="button" onClick={() => setStep(2)} className={cx(pillButton.primary, "w-full justify-center pl-5")}>
              Continuer
            </button>
          </>
        ) : (
          <>
            <div className="rounded-2xl bg-warning-50 p-4 text-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-400">
              Ne mettez pas ici les bénéfices de vos boutiques : ils sont déjà comptés à partir de vos ventes. Indiquez seulement les revenus qui viennent d&apos;ailleurs (salaire du conjoint, loyers perçus, pension…).
            </div>
            <div className="space-y-3">
              {incomes.map((inc, i) => (
                <div key={i} className="space-y-3 rounded-2xl bg-gray-50 p-4 dark:bg-white/[0.03]">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-700 dark:text-gray-300">Revenu {i + 1}</span>
                    <button
                      type="button"
                      aria-label={`Supprimer le revenu ${i + 1}`}
                      onClick={() => setIncomes((a) => a.filter((_, j) => j !== i))}
                      className="flex h-10 w-10 items-center justify-center rounded-full text-gray-400 transition hover:bg-white hover:text-error-500 dark:hover:bg-white/10"
                    >
                      <TrashBinIcon aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                  <div>
                    <Label htmlFor={`inc-label-${i}`}>Provenance</Label>
                    <Input id={`inc-label-${i}`} placeholder="Ex. Salaire du conjoint" value={inc.label} onChange={(e) => setIncomes((a) => a.map((v, j) => (j === i ? { ...v, label: e.target.value } : v)))} />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <Label htmlFor={`inc-amount-${i}`}>{`Montant (${currency})`}</Label>
                      <Input id={`inc-amount-${i}`} type="number" min="0" placeholder="0" value={inc.amount || ""} onChange={(e) => setIncomes((a) => a.map((v, j) => (j === i ? { ...v, amount: num(e.target.value) } : v)))} />
                    </div>
                    <div>
                      <Label htmlFor={`inc-freq-${i}`}>Fréquence</Label>
                      <select id={`inc-freq-${i}`} value={inc.frequency} onChange={(e) => setIncomes((a) => a.map((v, j) => (j === i ? { ...v, frequency: e.target.value as IncomeFrequency } : v)))} className={selectCls}>
                        {(Object.keys(INCOME_FREQUENCY_LABELS) as IncomeFrequency[]).map((f) => (
                          <option key={f} value={f}>
                            {INCOME_FREQUENCY_LABELS[f]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              ))}
              <button type="button" onClick={() => setIncomes((a) => a.concat({ label: "", amount: 0, frequency: "MONTHLY" }))} className="inline-flex h-11 items-center gap-2 rounded-full px-3 text-sm text-brand-600 transition hover:bg-brand-25 dark:text-brand-300 dark:hover:bg-white/[0.06]">
                <PlusIcon aria-hidden="true" className="h-4 w-4" />
                Ajouter un revenu
              </button>
            </div>
            <div>
              <Label htmlFor="hh-dependants">Personnes à charge</Label>
              <Input id="hh-dependants" type="number" min="0" placeholder="0" value={dependants || ""} onChange={(e) => setDependants(Math.max(0, Math.floor(num(e.target.value))))} />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Enfants et proches qui dépendent de votre foyer.</p>
            </div>
            {error && (
              <p role="alert" className="rounded-2xl bg-error-50 p-3 text-sm text-error-600 dark:bg-error-500/10 dark:text-error-400">
                {error}
              </p>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <button type="button" onClick={() => setStep(1)} disabled={saving} className={cx(ghost, "sm:flex-1")}>
                Retour
              </button>
              <button type="button" onClick={submit} disabled={saving} className={cx(pillButton.primary, "justify-center pl-5 sm:flex-1")}>
                {saving ? "Enregistrement…" : "Enregistrer le ménage"}
              </button>
            </div>
          </>
        )}
      </div>
    </Drawer>
  );
}

/* ── Garanties déclarées ─────────────────────────────────────────────────── */

const GUARANTEE_FIELDS = [
  { key: "savings", label: "Épargne bloquée", hint: "Somme que vous acceptez de bloquer en garantie." },
  { key: "householdGoods", label: "Biens du ménage", hint: "Valeur de vos biens (électroménager, mobilier, moto…), estimée honnêtement." },
  { key: "realEstate", label: "Bien immeuble", hint: "Valeur d'une parcelle ou d'une maison avec titre à votre nom." },
  { key: "coDebtor", label: "Engagement d'un co-débiteur", hint: "Montant pour lequel une personne s'engage avec vous." },
  { key: "rentalDeposit", label: "Dépôt de garantie chez le bailleur", hint: "Compté pour zéro : une institution ne peut pas le saisir." },
] as const;

export function GuaranteesDrawer({ isOpen, onClose, household }: { isOpen: boolean; onClose: () => void; household: HouseholdData }) {
  const router = useRouter();
  const g = household.declaredGuarantees;
  const [values, setValues] = useState<Record<string, number>>({
    savings: g.savings ?? 0, householdGoods: g.householdGoods ?? 0, realEstate: g.realEstate ?? 0, coDebtor: g.coDebtor ?? 0, rentalDeposit: g.rentalDeposit ?? 0,
  });
  const [label, setLabel] = useState(g.coDebtorLabel ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    setError("");
    const r = await saveHousehold({ declaredGuarantees: { ...values, coDebtorLabel: label } });
    setSaving(false);
    if (!r.success) {
      setError(r.message);
      return;
    }
    onClose();
    router.refresh();
  };

  return (
    <Drawer isOpen={isOpen} onClose={onClose} loading={saving} title="Garanties que vous pouvez proposer" description={`Montants en ${household.currency}. Laissez vide ce que vous n'avez pas.`}>
      <div className="space-y-4">
        {GUARANTEE_FIELDS.map((f) => (
          <div key={f.key}>
            <Label htmlFor={`g-${f.key}`}>{`${f.label} (${household.currency})`}</Label>
            <Input id={`g-${f.key}`} type="number" min="0" placeholder="0" value={values[f.key] || ""} onChange={(e) => setValues({ ...values, [f.key]: num(e.target.value) })} />
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{f.hint}</p>
          </div>
        ))}
        <div>
          <Label htmlFor="g-co-label">Nom du co-débiteur (facultatif)</Label>
          <Input id="g-co-label" value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
        <p className="rounded-2xl bg-brand-25 p-4 text-sm text-gray-600 dark:bg-white/[0.04] dark:text-gray-300">
          Ces garanties sont déclaratives : l&apos;institution vérifiera chaque pièce. Elles sont comptées avec une décote prudente.
        </p>
        {error && (
          <p role="alert" className="rounded-2xl bg-error-50 p-3 text-sm text-error-600 dark:bg-error-500/10 dark:text-error-400">
            {error}
          </p>
        )}
        <button type="button" onClick={submit} disabled={saving} className={cx(pillButton.primary, "w-full justify-center pl-5")}>
          {saving ? "Enregistrement…" : "Enregistrer les garanties"}
        </button>
      </div>
    </Drawer>
  );
}
