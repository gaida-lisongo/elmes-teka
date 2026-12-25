"use client";

import { exerciceDays } from "@/lib/business/exercice";
import { useState } from "react";

import { requestPartnerShare, type ShareableAnnee, type ShowcasePartner } from "@/actions/partner-sharing.actions";
import TextArea from "@/components/form/input/TextArea";
import { Avatar, cx, pillButton } from "@/components/console/ui";
import { Drawer } from "@/components/ui/drawer";
import { PARTNER_TYPE_LABELS } from "@/lib/partners/constants";
import { SHARE_DURATIONS_MONTHS, SHARE_SCOPES, SHARE_SCOPE_LABELS, type ShareScope } from "@/lib/partners/sharing";

const STEPS = ["Partenaire", "Exercices", "Durée et données", "Consentement"] as const;

/**
 * Demande de partage en 4 étapes : partenaire, exercices, durée et données partagées, consentement explicite.
 * Le consentement est horodaté côté serveur ; rien n'est visible du partenaire avant son acceptation.
 */
export default function PartnerShareDrawer({
  partners,
  annees,
  initialPartnerId,
  onClose,
  onDone,
}: {
  partners: ShowcasePartner[];
  annees: ShareableAnnee[];
  initialPartnerId: string | null;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [step, setStep] = useState(initialPartnerId ? 1 : 0);
  const [partnerId, setPartnerId] = useState<string | null>(initialPartnerId);
  const [anneeIds, setAnneeIds] = useState<string[]>(annees[0] ? [annees[0].id] : []);
  const [duration, setDuration] = useState<number>(3);
  const [scopes, setScopes] = useState<ShareScope[]>([...SHARE_SCOPES]);
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const partner = partners.find((p) => p.id === partnerId) ?? null;
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const canNext = step === 0 ? Boolean(partnerId) : step === 1 ? anneeIds.length > 0 : true;

  async function submit() {
    if (!partnerId) return;
    setBusy(true);
    setError("");
    const res = await requestPartnerShare({ partnerId, anneeIds, scopes, durationMonths: duration, message, consent });
    setBusy(false);
    if (!res.success) return setError(res.message);
    onDone(res.message);
  }

  const optionCard = (selected: boolean) =>
    cx("flex w-full items-start gap-3 rounded-2xl p-4 text-left transition min-h-11", selected ? "bg-brand-25 ring-2 ring-brand-500 dark:bg-brand-400/10" : "bg-gray-50 hover:bg-gray-100 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]");

  return (
    <Drawer isOpen onClose={onClose} loading={busy} size="xl" title="Demander le soutien d'un partenaire" description={`Étape ${step + 1} sur ${STEPS.length} · ${STEPS[step]}`}>
      <div className="space-y-5">
        <ol className="flex gap-1.5" aria-label="Progression">
          {STEPS.map((label, i) => (
            <li key={label} aria-current={i === step ? "step" : undefined} className={cx("h-1.5 flex-1 rounded-full", i <= step ? "bg-brand-500" : "bg-gray-200 dark:bg-white/10")} />
          ))}
        </ol>

        {step === 0 && (
          <ul className="space-y-3">
            {partners.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => setPartnerId(p.id)} aria-pressed={partnerId === p.id} className={optionCard(partnerId === p.id)}>
                  <Avatar name={p.institutionName} seed={p.id} />
                  <span className="min-w-0">
                    <span className="block text-[15px] text-gray-900 dark:text-white">{p.institutionName}</span>
                    <span className="block text-xs text-gray-500 dark:text-gray-400">{PARTNER_TYPE_LABELS[p.type]}{p.bccAgrement && p.bccAgrement !== "à vérifier" ? ` · agrément ${p.bccAgrement}` : ""}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {step === 1 && (
          <div className="space-y-3">
            {partner && <p className="text-sm text-gray-600 dark:text-gray-300">Demande adressée à <span className="text-gray-900 dark:text-white">{partner.institutionName}</span>. Quels exercices partager ?</p>}
            {annees.length === 0 ? (
              <p className="rounded-2xl bg-warning-50 p-4 text-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-300">Aucun exercice payé n&apos;est disponible au partage.</p>
            ) : (
              <ul className="space-y-3">
                {annees.map((a) => (
                  <li key={a.id}>
                    <button type="button" onClick={() => setAnneeIds((cur) => toggle(cur, a.id))} aria-pressed={anneeIds.includes(a.id)} className={optionCard(anneeIds.includes(a.id))}>
                      <span className="min-w-0">
                        <span className="block text-[15px] text-gray-900 dark:text-white">{a.label}</span>
                        <span className="block text-xs text-gray-500 dark:text-gray-400">{exerciceDays(a.debut, a.fin, "2-digit").debut} au {exerciceDays(a.debut, a.fin, "2-digit").fin}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-sm text-gray-900 dark:text-white">Durée du partage, à partir de l&apos;acceptation</p>
              <div className="flex flex-wrap gap-2">
                {SHARE_DURATIONS_MONTHS.map((m) => (
                  <button key={m} type="button" onClick={() => setDuration(m)} aria-pressed={duration === m} className={cx("inline-flex h-11 items-center rounded-full px-5 text-sm transition", duration === m ? "bg-brand-500 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-white/[0.06] dark:text-gray-200")}>
                    {m} mois
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm text-gray-900 dark:text-white">Données partagées</p>
              <ul className="space-y-2">
                {SHARE_SCOPES.map((sc) => {
                  const locked = sc === "RESUME";
                  const on = scopes.includes(sc);
                  return (
                    <li key={sc}>
                      <button type="button" disabled={locked} onClick={() => setScopes((cur) => toggle(cur, sc))} aria-pressed={on} className={cx(optionCard(on), locked && "cursor-default")}>
                        <span aria-hidden="true" className={cx("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs", on ? "border-brand-500 bg-brand-500 text-white" : "border-gray-300 dark:border-white/20")}>{on ? "✓" : ""}</span>
                        <span className="min-w-0">
                          <span className="block text-sm text-gray-900 dark:text-white">{SHARE_SCOPE_LABELS[sc].label}{locked ? " (toujours inclus)" : ""}</span>
                          <span className="block text-xs text-gray-500 dark:text-gray-400">{SHARE_SCOPE_LABELS[sc].hint}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">Les données personnelles de vos clients ne sont jamais partagées.</p>
            </div>
            <div>
              <label htmlFor="share-message" className="mb-1.5 block text-sm text-gray-900 dark:text-white">Message pour l&apos;institution (facultatif)</label>
              <TextArea rows={3} value={message} onChange={setMessage} placeholder="Ex. : je souhaite financer l'achat de stock avant la rentrée." />
            </div>
          </div>
        )}

        {step === 3 && partner && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-gray-50 p-4 text-sm dark:bg-white/[0.03]">
              <p className="text-gray-900 dark:text-white">{partner.institutionName}</p>
              <p className="mt-2 text-gray-600 dark:text-gray-300">Exercices : {annees.filter((a) => anneeIds.includes(a.id)).map((a) => a.label).join(", ")}</p>
              <p className="text-gray-600 dark:text-gray-300">Durée : {duration} mois à partir de l&apos;acceptation</p>
              <p className="text-gray-600 dark:text-gray-300">Données : {scopes.map((s) => SHARE_SCOPE_LABELS[s].label.split(",")[0]).join(" · ")}</p>
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-brand-25 p-4 dark:bg-brand-400/10">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-brand-500" />
              <span className="text-sm text-gray-800 dark:text-gray-100">
                J&apos;autorise {partner.institutionName} à consulter, en lecture seule, les données listées ci-dessus pour les exercices choisis, pendant {duration} mois à compter de son acceptation.
                Je peux révoquer ce partage à tout moment, et chaque consultation sera enregistrée dans mon journal d&apos;accès.
              </span>
            </label>
            {error && <p role="alert" className="text-sm text-error-500">{error}</p>}
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-2">
          <button type="button" disabled={busy} onClick={() => (step === 0 || (step === 1 && initialPartnerId) ? onClose() : setStep(step - 1))} className={pillButton.ghost}>
            {step === 0 || (step === 1 && initialPartnerId) ? "Annuler" : "Retour"}
          </button>
          {step < 3 ? (
            <button type="button" disabled={!canNext} onClick={() => setStep(step + 1)} className={cx(pillButton.primary, "disabled:opacity-50")}>Continuer</button>
          ) : (
            <button type="button" disabled={!consent || busy} onClick={submit} className={cx(pillButton.primary, "disabled:opacity-50")}>{busy ? "Envoi…" : "Envoyer la demande"}</button>
          )}
        </div>
      </div>
    </Drawer>
  );
}
