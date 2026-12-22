"use client";

import { useMemo, useState } from "react";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Money from "@/components/common/Money";
import { Empty, Panel, ProgressLine, cx } from "@/components/console/ui";
import { AngleDownIcon, AngleUpIcon, DollarLineIcon } from "@/icons";
import { installmentFit, simulateLoan, type CreditDossier } from "@/lib/credit/analysis";
import type { RepaymentMode } from "@/lib/credit/params";

const pct = (v: number | null, digits = 1) => (v === null ? "—" : `${(v * 100).toFixed(digits).replace(".", ",")} %`);
const ghostBtn =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm text-gray-700 ring-1 ring-gray-200/70 transition hover:bg-gray-50 disabled:opacity-40 dark:bg-white/[0.05] dark:text-gray-200 dark:ring-white/10";
const selectCls =
  "h-11 w-full appearance-none rounded-lg border border-gray-300 bg-white px-3.5 text-sm text-gray-800 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-400 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/** Simulateur de crédit : calcul côté client avec la fonction pure `simulateLoan` du moteur. */
export default function LoanSimulator({ dossier, audience = "tenant" }: { dossier: CreditDossier; audience?: "tenant" | "partner" }) {
  // Le même simulateur sert au commerçant et à l'institution : seuls les libellés changent.
  const whose = audience === "partner" ? "la capacité du commerçant" : "votre capacité";
  const cur = dossier.currency;
  const loan = dossier.params.loan;
  const capacity = dossier.household.capacity.capacity;
  const initial = dossier.summary.status === "COMPLET" ? dossier.summary.recommendedAmount : null;
  const [amount, setAmount] = useState(initial ? String(Math.floor(initial)) : "");
  const [months, setMonths] = useState(String(dossier.summary.durationMonths));
  const [rate, setRate] = useState(String(Math.round((dossier.simulation?.monthlyRate ?? loan.monthlyRate) * 10000) / 100));
  const [mode, setMode] = useState<RepaymentMode>(loan.mode);
  const [feePct, setFeePct] = useState(String(loan.feeRate * 100));
  const [open, setOpen] = useState(false);

  const P = Number(amount) || 0;
  const n = Math.round(Number(months)) || 0;
  const r = (Number(rate.replace(",", ".")) || 0) / 100;
  const fee = (Number(feePct.replace(",", ".")) || 0) / 100;
  const sim = useMemo(
    () => (P > 0 && n >= 1 && n <= 120 ? simulateLoan(P, n, r, mode, cur, fee, loan.feeFixed) : null),
    [P, n, r, mode, cur, fee, loan.feeFixed],
  );
  const fit = sim ? installmentFit(sim.installment, capacity, cur) : null;
  const ratio = fit?.ratio ?? null;

  return (
    <Panel index={13} title="Simulateur de crédit" subtitle={`Testez un montant, une durée et un taux : l'échéance est comparée à ${whose}.`}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <Label htmlFor="sim-amount">{`Montant (${cur})`}</Label>
          <Input id="sim-amount" type="number" min="0" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="sim-months">Durée (mois)</Label>
          <Input id="sim-months" type="number" min="1" step={1} value={months} onChange={(e) => setMonths(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="sim-rate">Taux par mois (%)</Label>
          <Input id="sim-rate" type="number" min="0" step={0.1} value={rate} onChange={(e) => setRate(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="sim-mode">Mode de calcul</Label>
          <select id="sim-mode" value={mode} onChange={(e) => setMode(e.target.value as RepaymentMode)} className={selectCls}>
            <option value="D">Dégressif</option>
            <option value="C">Intérêt constant</option>
          </select>
        </div>
        <div>
          <Label htmlFor="sim-fee">Frais de dossier (%)</Label>
          <Input id="sim-fee" type="number" min="0" step={0.1} value={feePct} onChange={(e) => setFeePct(e.target.value)} />
        </div>
      </div>

      {!sim ? (
        <div className="mt-5">
          <Empty icon={<DollarLineIcon aria-hidden="true" />} title="Saisissez un montant" hint="Le montant, la durée (1 à 120 mois) et le taux donnent l'échéance, le coût total et le taux effectif." />
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Figure label="Échéance mensuelle" value={<Money amount={sim.installment} currency={cur} />} />
            <Figure label="Total remboursé" value={<Money amount={sim.totalRepaid} currency={cur} />} />
            <Figure label="Intérêts et frais" value={<Money amount={sim.totalInterest + sim.fees} currency={cur} />} />
            <Figure label="Taux effectif" value={sim.tieMonthly === null ? "—" : `${pct(sim.tieMonthly, 2)} / mois`} hint={sim.tieAnnualEffective === null ? undefined : `${pct(sim.tieAnnualEffective, 0)} par an`} />
          </div>
          <div className={cx("mt-3 rounded-2xl p-4", fit === null ? "bg-gray-50 dark:bg-white/[0.03]" : fit.within ? "bg-success-50 dark:bg-success-500/10" : "bg-error-50 dark:bg-error-500/10")}>
            {fit === null || ratio === null ? (
              <p className="text-sm text-gray-600 dark:text-gray-300">Capacité de remboursement non calculable : l&apos;échéance ne peut pas être comparée.</p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className={fit.within ? "text-success-700 dark:text-success-400" : "text-error-700 dark:text-error-400"}>
                    {fit.within ? `Échéance dans ${whose}` : `Échéance au-dessus de ${whose}`}
                  </span>
                  <span className="num text-gray-900 dark:text-white">{pct(ratio, 0)}</span>
                </div>
                <div className="mt-2">
                  <ProgressLine percent={Math.min(100, ratio * 100)} tone={fit.within ? "success" : "error"} />
                </div>
                <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">Échéance divisée par la capacité mensuelle. Au-delà de 100 %, {audience === "partner" ? "le remboursement est à risque" : "vous risquez de ne pas pouvoir rembourser"}.</p>
              </>
            )}
          </div>
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={cx(ghostBtn, "mt-4")}>
            {open ? <AngleUpIcon aria-hidden="true" className="h-4 w-4" /> : <AngleDownIcon aria-hidden="true" className="h-4 w-4" />}
            {open ? "Masquer l'échéancier" : "Voir l'échéancier"}
          </button>
          {open && (
            <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {sim.schedule.map((row) => (
                <li key={row.n} className="flex items-center justify-between gap-3 rounded-2xl bg-gray-50 px-4 py-3 text-sm dark:bg-white/[0.03]">
                  <div>
                    <p className="text-gray-900 dark:text-white">{`Mois ${row.n}`}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{`Capital ${Math.round(row.principal).toLocaleString("fr-FR")} · intérêt ${Math.round(row.interest).toLocaleString("fr-FR")}`}</p>
                  </div>
                  <div className="text-right">
                    <p className="num text-gray-900 dark:text-white">
                      <Money amount={row.payment} currency={cur} />
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{`reste ${Math.round(row.balance).toLocaleString("fr-FR")}`}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Panel>
  );
}

function Figure({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-[20px] bg-brand-25 p-4 dark:bg-white/[0.04]">
      <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
      <p className="num mt-1 text-xl font-light text-gray-900 dark:text-white">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{hint}</p>}
    </div>
  );
}
