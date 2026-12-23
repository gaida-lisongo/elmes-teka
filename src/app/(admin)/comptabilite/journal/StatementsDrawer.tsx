"use client";

import { useState } from "react";

import { pillButton, cx } from "@/components/console/ui";
import { Drawer } from "@/components/ui/drawer";
import { AlertIcon, DownloadIcon } from "@/icons";
import { exportFinancialStatements } from "@/actions/etats-financiers.actions";
import { statementPeriod, type PeriodChoice } from "@/lib/financial-statements/period";
import { statementDate } from "@/lib/financial-statements/pdf";

const PRESETS: Array<{ value: PeriodChoice; label: string }> = [
  { value: "semaine", label: "7 jours" },
  { value: 1, label: "1 mois" },
  { value: 3, label: "3 mois" },
  { value: 6, label: "6 mois" },
  { value: 12, label: "12 mois" },
];

/** Choix de la période, puis téléchargement du PDF des états financiers. */
export default function StatementsDrawer({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [choice, setChoice] = useState<PeriodChoice>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const period = statementPeriod(choice);

  const choose = (value: PeriodChoice) => {
    setChoice(value);
    setError(null);
  };

  const download = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await exportFinancialStatements(choice);
      if (!result.success) {
        setError(result.message);
        return;
      }
      const url = URL.createObjectURL(new Blob([new Uint8Array(result.data.buffer)], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = result.data.filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Les états financiers n'ont pas pu être générés. Réessayez dans un instant.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Drawer isOpen={isOpen} onClose={onClose} loading={loading} title="États financiers" description="Choisissez la période, puis téléchargez le PDF.">
      <div className="flex flex-col gap-5">
        <div role="group" aria-label="Période" className="grid grid-cols-3 gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => choose(p.value)}
              aria-pressed={choice === p.value}
              className={cx(
                "h-11 rounded-full text-sm transition",
                choice === p.value ? "bg-brand-500 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-white/[0.06] dark:text-gray-200"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        <label className="flex flex-col gap-1.5 text-sm text-gray-700 dark:text-gray-300">
          Ou choisissez le nombre de mois
          <select
            value={typeof choice === "number" ? choice : ""}
            onChange={(e) => choose(Number(e.target.value))}
            className="h-11 rounded-2xl border border-gray-200 bg-white px-4 text-sm text-gray-800 outline-none focus:border-brand-400 dark:border-white/10 dark:bg-[#0B1628] dark:text-white"
          >
            {typeof choice !== "number" && <option value="">7 derniers jours choisis</option>}
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n === 1 ? "Dernier mois" : `${n} derniers mois`}
              </option>
            ))}
          </select>
        </label>

        <p aria-live="polite" className="rounded-[20px] bg-gray-50 px-4 py-3 text-sm text-gray-700 dark:bg-white/[0.04] dark:text-gray-200">
          Du <strong>{statementDate(period.start)}</strong> au <strong>{statementDate(period.end)}</strong>
        </p>

        {error && (
          <p role="alert" className="flex items-center gap-3 rounded-[20px] bg-error-50 px-4 py-3 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-300 [&_svg]:h-5 [&_svg]:w-5">
            <AlertIcon aria-hidden="true" />
            {error}
          </p>
        )}

        <button type="button" onClick={download} disabled={loading} className={cx(pillButton.primary, "justify-center")}>
          <span className={pillButton.primaryIcon}>
            <DownloadIcon aria-hidden="true" />
          </span>
          {loading ? "Préparation du PDF…" : "Télécharger le PDF"}
        </button>

        <p className="text-xs text-gray-500 dark:text-gray-400">
          Document établi à partir de vos saisies, non audité ni certifié. Il suit votre monnaie de travail ; les USD et les CDF ne sont jamais additionnés.
        </p>
      </div>
    </Drawer>
  );
}
