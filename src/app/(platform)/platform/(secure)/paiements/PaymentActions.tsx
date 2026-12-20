"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  adminSetPaymentState,
  adminValidatePaymentManually,
  adminVerifyFlexpayPayment,
} from "@/actions/platform-tenant.actions";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { Drawer } from "@/components/ui/drawer";
import Label from "@/components/form/Label";
import TextArea from "@/components/form/input/TextArea";
import type { AnneePaymentInfo } from "@/lib/platform/tenant-detail";
import ActionMenu from "@/components/platform/ActionMenu";
import { StatusPill, type Tone } from "@/components/platform/ui";

export const PROVIDER_TONE: Record<string, Tone> = { PAID: "success", PENDING: "warning", FAILED: "error" };
export const PROVIDER_LABEL: Record<string, string> = { PAID: "Payé", PENDING: "En attente", FAILED: "Échoué" };

export function ProviderBadge({ status, manual }: { status: string; manual?: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <StatusPill tone={PROVIDER_TONE[status] ?? "neutral"}>{PROVIDER_LABEL[status] ?? status}</StatusPill>
      {manual && (
        <StatusPill tone="info" dot={false}>
          Manuel
        </StatusPill>
      )}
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
  if (!actionable) return null;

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
      <ActionMenu
        label={`Actions sur le paiement ${annee.label}`}
        items={[
          {
            label: pending ? "Vérification…" : "Vérifier auprès de FlexPay",
            hidden: !annee.orderNumber,
            disabled: pending,
            onClick: () => { setFeedback(null); run(() => adminVerifyFlexpayPayment(tenantId, annee.id), false); },
          },
          { label: "Valider à la main", onClick: () => { setFeedback(null); setDialog("manual"); } },
          annee.providerStatus === "PENDING"
            ? { label: "Annuler le paiement", danger: true, onClick: () => { setFeedback(null); setDialog("cancel"); } }
            : { label: "Ré-ouvrir le paiement", onClick: () => { setFeedback(null); setDialog("reopen"); } },
        ]}
      />
      {feedback && dialog === null && (
        <p role="status" className={`mt-1.5 text-xs ${feedback.ok ? "text-success-600" : "text-error-600"}`}>{feedback.msg}</p>
      )}

      <Drawer isOpen={dialog === "manual"} onClose={close} loading={pending} title="Valider ce paiement à la main">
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
      </Drawer>

      <Drawer isOpen={dialog === "cancel" || dialog === "reopen"} onClose={close} loading={pending} title={dialog === "cancel" ? "Annuler ce paiement ?" : "Ré-ouvrir ce paiement ?"}>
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
      </Drawer>
    </>
  );
}
