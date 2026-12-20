"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  adminSetPaymentState,
  adminValidatePaymentManually,
  adminVerifyFlexpayPayment,
} from "@/actions/platform-tenant.actions";
import Alert from "@/components/ui/alert/Alert";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import Label from "@/components/form/Label";
import TextArea from "@/components/form/input/TextArea";
import type { AnneePaymentInfo } from "@/lib/platform/tenant-detail";

export const PROVIDER_COLOR = { PAID: "success", PENDING: "warning", FAILED: "error" } as const;
export const PROVIDER_LABEL: Record<string, string> = { PAID: "Payé", PENDING: "En attente", FAILED: "Échoué" };

export function ProviderBadge({ status, manual }: { status: string; manual?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Badge color={PROVIDER_COLOR[status as keyof typeof PROVIDER_COLOR] ?? "light"} size="sm">
        {PROVIDER_LABEL[status] ?? status}
      </Badge>
      {manual && <Badge color="info" size="sm">Manuel</Badge>}
    </span>
  );
}

type Dialog = "manual" | "cancel" | "reopen" | null;

/** Actions de paiement d'un exercice : vérification FlexPay, validation manuelle (avec note), annulation, ré-ouverture. */
export default function PaymentActions({ tenantId, annee, tenantName }: { tenantId: string; annee: AnneePaymentInfo; tenantName?: string }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [pending, start] = useTransition();

  const actionable = annee.status === "PENDING" && annee.providerStatus !== "PAID";
  if (!actionable) return <span className="text-xs text-gray-400">Aucune action</span>;

  function close() {
    setDialog(null);
    setNote("");
    setConfirmed(false);
    setFeedback(null);
  }

  function run(task: () => Promise<{ success: boolean; message: string }>, closeOnSuccess = true) {
    start(async () => {
      const res = await task();
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) {
        router.refresh();
        if (closeOnSuccess) setTimeout(close, 900);
      }
    });
  }

  const noteTooShort = note.trim().length < 5;

  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {annee.orderNumber && (
          <button
            type="button"
            onClick={() => { setFeedback(null); run(() => adminVerifyFlexpayPayment(tenantId, annee.id), false); }}
            disabled={pending}
            className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs text-gray-700 hover:bg-gray-50 focus:outline-hidden focus:ring-2 focus:ring-brand-500 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.03]"
          >
            {pending ? "Vérification…" : "Vérifier FlexPay"}
          </button>
        )}
        <button
          type="button"
          onClick={() => { setFeedback(null); setDialog("manual"); }}
          className="rounded-lg bg-brand-500 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-brand-600 focus:outline-hidden focus:ring-2 focus:ring-brand-500 focus:ring-offset-1"
        >
          Valider à la main
        </button>
        {annee.providerStatus === "PENDING" ? (
          <button type="button" onClick={() => { setFeedback(null); setDialog("cancel"); }} className="rounded-lg border border-error-200 px-2.5 py-1.5 text-xs text-error-600 hover:bg-error-50 focus:outline-hidden focus:ring-2 focus:ring-error-500 dark:border-error-800 dark:text-error-400">
            Annuler
          </button>
        ) : (
          <button type="button" onClick={() => { setFeedback(null); setDialog("reopen"); }} className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs text-gray-700 hover:bg-gray-50 focus:outline-hidden focus:ring-2 focus:ring-brand-500 dark:border-gray-700 dark:text-gray-300">
            Ré-ouvrir
          </button>
        )}
      </div>
      {feedback && dialog === null && (
        <p role="status" className={`mt-1.5 text-xs ${feedback.ok ? "text-success-600" : "text-error-600"}`}>{feedback.msg}</p>
      )}

      <Modal isOpen={dialog === "manual"} onClose={close} loading={pending} className="max-w-lg p-6 sm:p-7">
        <h3 className="pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">Valider ce paiement à la main</h3>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {tenantName ? `${tenantName} · ` : ""}Exercice {annee.label} · {annee.amount.toLocaleString("fr-FR")} {annee.currency} · pack {annee.plan}
        </p>
        <div className="mt-4">
          <Alert variant="warning" title="Action sensible" message="L'exercice devient actif et payé tout de suite. À réserver aux cas où vous avez la preuve du paiement (FlexPay en panne, reçu mobile money). Votre adresse et la note sont enregistrées dans l'exercice." />
        </div>
        <div className="mt-4">
          <Label htmlFor="manual-note">Note obligatoire (raison, référence de la preuve)</Label>
          <TextArea id="manual-note" rows={3} value={note} onChange={setNote} placeholder="Ex. Reçu M-Pesa n° 8841, FlexPay indisponible le 12/03" error={note.length > 0 && noteTooShort} hint={note.length > 0 && noteTooShort ? "Au moins 5 caractères." : ""} />
        </div>
        <label className="mt-4 flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-500" />
          Je confirme avoir vérifié que ce paiement a bien été reçu.
        </label>
        {feedback && <p role="status" className={`mt-3 text-sm ${feedback.ok ? "text-success-600" : "text-error-600"}`}>{feedback.msg}</p>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" size="sm" onClick={close} disabled={pending}>Annuler</Button>
          <Button size="sm" loading={pending} disabled={!confirmed || noteTooShort} onClick={() => run(() => adminValidatePaymentManually(tenantId, annee.id, { note, confirm: confirmed }))}>
            Valider le paiement
          </Button>
        </div>
      </Modal>

      <Modal isOpen={dialog === "cancel" || dialog === "reopen"} onClose={close} loading={pending} className="max-w-md p-6 sm:p-7">
        <h3 className="pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">
          {dialog === "cancel" ? "Annuler ce paiement ?" : "Ré-ouvrir ce paiement ?"}
        </h3>
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
          {dialog === "cancel"
            ? `Le paiement de l'exercice ${annee.label} passe en « Échoué ». Le client pourra relancer un paiement.`
            : `Le paiement de l'exercice ${annee.label} repasse en « En attente » et pourra être vérifié à nouveau.`}
        </p>
        {feedback && <p role="status" className={`mt-3 text-sm ${feedback.ok ? "text-success-600" : "text-error-600"}`}>{feedback.msg}</p>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" size="sm" onClick={close} disabled={pending}>Retour</Button>
          <Button size="sm" loading={pending} onClick={() => run(() => adminSetPaymentState(tenantId, annee.id, dialog === "cancel" ? "CANCEL" : "REOPEN"))}>
            Confirmer
          </Button>
        </div>
      </Modal>
    </>
  );
}
