"use client";

import { useMemo } from "react";
import Money from "@/components/common/Money";
import { useCurrency } from "@/context/CurrencyContext";
import { cx } from "@/components/console/ui";
import { totalsByCurrency, type CurrencyLine } from "@/lib/utils/money";

/**
 * Grand chiffre monétaire du kit console (StatCard, carte héros…), un total PAR devise :
 * - préférence USD ou CDF : seule cette devise, en grand (0 si aucune ligne) ;
 * - « Toutes » : une ligne par devise présente, la première en grand, les autres en retrait.
 * Jamais d'addition ni de concaténation USD + CDF.
 * `signed` colore le résultat (bénéfice en vert, déficit en rouge, signe « − »).
 */
export default function MoneyFigure({
  lines,
  signed = false,
  emptyLabel = "Aucun montant",
  secondaryClassName = "text-sm",
}: {
  lines: readonly CurrencyLine[];
  signed?: boolean;
  emptyLabel?: string;
  /** Taille des devises en retrait (préférence « Toutes »). */
  secondaryClassName?: string;
}) {
  const { preference } = useCurrency();
  const totals = useMemo(() => totalsByCurrency(lines, preference), [lines, preference]);

  if (totals.length === 0) {
    return preference === "ALL" ? <span>{emptyLabel}</span> : <Money amount={0} currency={preference} />;
  }

  const tone = (amount: number) =>
    signed ? (amount >= 0 ? "text-success-600 dark:text-success-400" : "text-error-600 dark:text-error-400") : undefined;

  return (
    <span className="flex flex-col">
      {totals.map((t, i) => (
        <span key={t.currency} className={cx(i > 0 && cx("mt-1.5 font-normal opacity-80", secondaryClassName), tone(t.amount))}>
          {signed && t.amount < 0 && "−"}
          <Money amount={signed ? Math.abs(t.amount) : t.amount} currency={t.currency} />
          {signed && <span className="sr-only">{t.amount >= 0 ? " de bénéfice" : " de déficit"}</span>}
        </span>
      ))}
    </span>
  );
}
