"use client";

import Label from "@/components/form/Label";
import { exercicePeriod } from "@/lib/business/exercice";

const MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

const selectClass =
  "h-11 w-full rounded-xl border border-gray-300 bg-transparent px-4 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 disabled:opacity-60 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

interface Props {
  id: string;
  /** Mois de début « AAAA-MM ». */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
}

/** Mois et année de début d'un exercice. La fin est calculée et affichée, jamais saisie. */
export default function MonthStartField({ id, value, onChange, error, disabled }: Props) {
  const [year, month] = value.split("-");
  const thisYear = new Date().getFullYear();
  const years = [...new Set([thisYear - 1, thisYear, thisYear + 1, thisYear + 2, Number(year)])].filter(Boolean).sort((a, b) => a - b);
  const period = exercicePeriod(value);

  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor={`${id}-mois`}>Mois de début *</Label>
          <select id={`${id}-mois`} disabled={disabled} value={month} onChange={(e) => onChange(`${year}-${e.target.value}`)} aria-describedby={`${id}-fin`} className={selectClass}>
            {MONTHS.map((name, index) => (
              <option key={name} value={String(index + 1).padStart(2, "0")}>{name}</option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor={`${id}-annee`}>Année de début *</Label>
          <select id={`${id}-annee`} disabled={disabled} value={year} onChange={(e) => onChange(`${e.target.value}-${month}`)} aria-describedby={`${id}-fin`} className={selectClass}>
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>
      <p id={`${id}-fin`} aria-live="polite" className="mt-3 rounded-2xl bg-brand-25 px-4 py-3 text-sm text-gray-700 dark:bg-white/[0.04] dark:text-gray-300">
        {period ? `Votre exercice dure 12 mois, ${period.label}.` : "Choisissez le mois et l'année de début."}
      </p>
      {error && <p role="alert" className="mt-2 text-sm text-error-600 dark:text-error-400">{error}</p>}
    </div>
  );
}
