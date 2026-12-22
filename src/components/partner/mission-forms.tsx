"use client";

import { useState, type FormEvent } from "react";

import { moveMission, proposeRendezVous, validateDossier } from "@/actions/partner-missions.actions";
import { getApprovalReference, type ApprovalReference } from "@/actions/partner-reference.actions";
import Money from "@/components/common/Money";
import { cx, pillButton } from "@/components/console/ui";
import TextArea from "@/components/form/input/TextArea";
import { MEETING_MODES, MEETING_MODE_LABELS, type MeetingMode } from "@/lib/partners/missions";
import type { ActionResult } from "@/lib/utils/action-result";

/* Formulaires de réponse à une demande, communs à la boîte des demandes et au kanban. */

export type ResponseKind = "RDV" | "VALIDE" | "ANALYSE" | "CLOS";

export const fieldClass =
  "h-11 w-full min-w-0 rounded-2xl border-0 bg-gray-50 px-4 text-sm text-gray-800 outline-none ring-1 ring-gray-200/70 focus:bg-white focus:ring-brand-400 dark:bg-white/[0.05] dark:text-white dark:ring-white/10 dark:[color-scheme:dark]";
export const labelClass = "mb-1.5 block text-sm text-gray-700 dark:text-gray-300";
const dangerButton = "inline-flex h-11 items-center justify-center rounded-full bg-error-600 px-5 text-sm text-white transition hover:bg-error-700 disabled:opacity-60";

export function ResponseForm({
  shareId,
  kind,
  refusing = false,
  onCancel,
  onDone,
  onBusy,
}: {
  shareId: string;
  kind: ResponseKind;
  /** Clôture d'une demande en attente : c'est un refus. */
  refusing?: boolean;
  onCancel: () => void;
  onDone: (message: string) => void;
  onBusy?: (busy: boolean) => void;
}) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [mode, setMode] = useState<MeetingMode>("AGENCE");
  const [place, setPlace] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("");
  const [months, setMonths] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // `undefined` : pas encore lu ; `null` : non consultable (demande en attente, historique insuffisant…).
  const [reference, setReference] = useState<ApprovalReference | null | undefined>(undefined);
  const [overrun, setOverrun] = useState(false);
  const above = !!reference && reference.currency === currency && Number(amount) > reference.amount;

  async function chooseCurrency(value: string) {
    setCurrency(value);
    setReference(undefined);
    setOverrun(false);
    if (!value) return;
    try {
      const res = await getApprovalReference(shareId, value);
      setReference(res.success ? res.data : null);
    } catch {
      setReference(null);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (kind === "VALIDE" && above && !overrun) return setError("Le montant dépasse le montant recommandé : confirmez-le explicitement ou corrigez-le.");
    setBusy(true);
    onBusy?.(true);
    let res: ActionResult<null>;
    try {
      res =
        kind === "RDV"
          ? await proposeRendezVous(shareId, { date, time, mode, place, note })
          : kind === "VALIDE"
            ? await validateDossier(shareId, { amount, currency, durationMonths: months, note })
            : await moveMission(shareId, kind, note);
    } catch {
      res = { success: false, message: "L'enregistrement a échoué. Vérifiez votre connexion." };
    }
    setBusy(false);
    onBusy?.(false);
    if (!res.success) return setError(res.message);
    onDone(res.message);
  }

  const submitLabel =
    kind === "RDV" ? "Proposer ce rendez-vous" : kind === "VALIDE" ? "Valider le dossier" : kind === "ANALYSE" ? "Passer en analyse" : refusing ? "Refuser définitivement" : "Clore la mission";

  return (
    <form onSubmit={submit} className="space-y-4">
      {kind === "RDV" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <label className="min-w-0"><span className={labelClass}>Date</span><input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={fieldClass} /></label>
            <label className="min-w-0"><span className={labelClass}>Heure (Kinshasa)</span><input type="time" required value={time} onChange={(e) => setTime(e.target.value)} className={fieldClass} /></label>
          </div>
          <label className="block">
            <span className={labelClass}>Mode</span>
            <select value={mode} onChange={(e) => setMode(e.target.value as MeetingMode)} className={fieldClass}>
              {MEETING_MODES.map((m) => <option key={m} value={m} className="dark:bg-gray-900">{MEETING_MODE_LABELS[m]}</option>)}
            </select>
          </label>
          <label className="block">
            <span className={labelClass}>{mode === "TELEPHONE" ? "Numéro à appeler" : "Lieu"}</span>
            <input required maxLength={200} value={place} onChange={(e) => setPlace(e.target.value)} className={fieldClass} />
          </label>
        </>
      )}
      {kind === "VALIDE" && (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)_120px] gap-3">
            <label className="min-w-0"><span className={labelClass}>Montant accordé</span><input type="number" required min="0.01" step="0.01" inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setOverrun(false); setError(""); }} className={fieldClass} /></label>
            <label className="min-w-0">
              <span className={labelClass}>Devise</span>
              <select required value={currency} onChange={(e) => void chooseCurrency(e.target.value)} className={fieldClass}>
                <option value="" className="dark:bg-gray-900">Choisir</option>
                <option value="USD" className="dark:bg-gray-900">USD</option>
                <option value="CDF" className="dark:bg-gray-900">CDF</option>
              </select>
            </label>
          </div>
          {reference && reference.currency === currency && (
            <p className="rounded-2xl bg-brand-25 p-3 text-sm text-brand-800 dark:bg-brand-400/10 dark:text-brand-100">
              Montant finançable recommandé : <Money amount={reference.amount} currency={reference.currency} className="font-medium" /> ({reference.anneeLabel}{reference.provisional ? ", dossier provisoire" : ""}).
            </p>
          )}
          {currency && reference === null && <p className="text-xs text-gray-500 dark:text-gray-400">Montant recommandé non disponible pour cette demande.</p>}
          {above && (
            <div role="alert" className="rounded-2xl bg-error-50 p-4 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-300">
              <p>Le montant saisi dépasse le montant recommandé : le remboursement est à risque.</p>
              <label className="mt-2 flex min-h-11 items-center gap-2">
                <input type="checkbox" checked={overrun} onChange={(e) => setOverrun(e.target.checked)} className="h-4 w-4" />
                <span>J&apos;accorde quand même ce montant</span>
              </label>
            </div>
          )}
          <label className="block"><span className={labelClass}>Durée (en mois)</span><input type="number" required min="1" max="120" step="1" value={months} onChange={(e) => setMonths(e.target.value)} className={fieldClass} /></label>
        </>
      )}
      {kind === "CLOS" && (
        <p className="rounded-2xl bg-error-50 p-4 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-300">
          {refusing
            ? "Refuser cette demande ? Le commerçant en sera informé et vous n'aurez aucun accès à son dossier."
            : "Clore cette mission ? Elle passe dans « Refusé ou clos » et ne pourra plus être déplacée. L'accès au dossier suit toujours la durée consentie."}
        </p>
      )}
      {kind === "ANALYSE" && refusing === false && <p className="text-sm text-gray-600 dark:text-gray-300">La demande passe en « Analyse en cours ». Le commerçant en est informé.</p>}
      <div>
        <span className={labelClass}>Note au commerçant (facultatif)</span>
        <TextArea rows={3} value={note} onChange={setNote} ariaLabel="Note au commerçant" placeholder="Ex. : apportez vos factures d'achat et votre pièce d'identité." />
      </div>
      {error && <p role="alert" className="text-sm text-error-600 dark:text-error-400">{error}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" disabled={busy} onClick={onCancel} className={pillButton.ghost}>Annuler</button>
        <button type="submit" disabled={busy} className={cx(kind === "CLOS" ? dangerButton : cx(pillButton.primary, "!pl-5"))}>{busy ? "Enregistrement…" : submitLabel}</button>
      </div>
    </form>
  );
}
