"use client";

import { useEffect, useState } from "react";
import {
  getPartnerAdminDetail,
  initializePartnerAccount,
  resetPartnerAccountPassword,
  type PartnerAdminDetail,
  type PartnerCredentials,
  type PartnerRow,
} from "@/actions/partners.actions";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { StatusPill, cx, pillButton } from "@/components/console/ui";

const showDateTime = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Compte de connexion du partenaire, partages en cours et journal d'accès (fiche administrateur). */
export default function PartnerAccountSection({ partner }: { partner: PartnerRow }) {
  const [detail, setDetail] = useState<PartnerAdminDetail | null>(null);
  const [error, setError] = useState("");
  const [email, setEmail] = useState(partner.contactEmail);
  const [credentials, setCredentials] = useState<PartnerCredentials | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    getPartnerAdminDetail(partner.id).then((res) => {
      if (!alive) return;
      if (res.success) setDetail(res.data);
      else setError(res.message);
    });
    return () => {
      alive = false;
    };
  }, [partner.id]);

  async function reload() {
    const res = await getPartnerAdminDetail(partner.id);
    if (res.success) setDetail(res.data);
  }

  async function create() {
    setBusy(true);
    setError("");
    const res = await initializePartnerAccount(partner.id, email);
    setBusy(false);
    if (!res.success) return setError(res.errors?.email ?? res.message);
    setCredentials(res.data);
    await reload();
  }

  async function reset() {
    setBusy(true);
    setError("");
    const res = await resetPartnerAccountPassword(partner.id);
    setBusy(false);
    if (!res.success) return setError(res.message);
    setCredentials(res.data);
  }

  return (
    <div className="space-y-4 border-t border-gray-100 pt-5 dark:border-white/10">
      <div>
        <h3 className="text-[15px] text-gray-900 dark:text-white">Compte de connexion</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400">Le partenaire se connecte sur la page de connexion habituelle, avec son e-mail ou son matricule.</p>
      </div>

      {!detail && !error && <p className="text-sm text-gray-500">Chargement…</p>}
      {error && <p className="text-sm text-error-500" role="alert">{error}</p>}

      {detail && !detail.account && (
        <div className="space-y-3 rounded-2xl bg-gray-50 p-4 dark:bg-white/[0.03]">
          <div>
            <Label>E-mail de connexion</Label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {partner.status !== "ACTIF" && <p className="text-xs text-warning-600">Le partenaire doit être au statut « Actif » pour pouvoir se connecter et apparaître dans la vitrine.</p>}
          <button type="button" onClick={create} disabled={busy} className={cx(pillButton.primary, "disabled:opacity-60")}>
            {busy ? "Création…" : "Initialiser le compte"}
          </button>
        </div>
      )}

      {detail?.account && (
        <div className="space-y-3 rounded-2xl bg-gray-50 p-4 dark:bg-white/[0.03]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm text-gray-900 dark:text-white">{detail.account.email}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{detail.account.matricule} · {detail.account.lastLoginAt ? `dernière connexion ${showDateTime(detail.account.lastLoginAt)}` : "jamais connecté"}</p>
            </div>
            <StatusPill tone={detail.account.status === "ACTIVE" ? "success" : "neutral"}>{detail.account.status === "ACTIVE" ? "Compte actif" : "Désactivé"}</StatusPill>
          </div>
          <button type="button" onClick={reset} disabled={busy} className={cx(pillButton.ghost, "disabled:opacity-60")}>
            {busy ? "…" : "Réinitialiser le mot de passe"}
          </button>
        </div>
      )}

      {credentials && (
        <div role="status" className="rounded-2xl bg-warning-50 p-4 text-sm text-gray-800 dark:bg-warning-500/10 dark:text-gray-100">
          <p className="mb-2 text-warning-700 dark:text-warning-400">À transmettre maintenant : ce mot de passe ne sera plus affiché.</p>
          <p>E-mail : <span className="select-all">{credentials.email}</span></p>
          <p>Matricule : <span className="select-all">{credentials.matricule}</span></p>
          <p>Mot de passe provisoire : <span className="select-all font-mono">{credentials.temporaryPassword}</span></p>
        </div>
      )}

      {detail && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-gray-50 p-3 dark:bg-white/[0.03]"><p className="text-xs text-gray-500">Demandes en attente</p><p className="text-xl font-light text-gray-900 dark:text-white">{detail.shares.pending}</p></div>
            <div className="rounded-2xl bg-gray-50 p-3 dark:bg-white/[0.03]"><p className="text-xs text-gray-500">Partages actifs</p><p className="text-xl font-light text-gray-900 dark:text-white">{detail.shares.accepted}</p></div>
          </div>
          <div>
            <h3 className="mb-2 text-[15px] text-gray-900 dark:text-white">Journal d&apos;accès</h3>
            {detail.accessLog.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">Aucune consultation de dossier pour le moment.</p>
            ) : (
              <ul className="space-y-2">
                {detail.accessLog.map((l) => (
                  <li key={l.id} className="rounded-2xl bg-gray-50 px-4 py-3 text-sm dark:bg-white/[0.03]">
                    <p className="text-gray-900 dark:text-white">{l.tenantName} · {l.anneeLabel}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{l.action === "EXPORT_PDF" ? "Export PDF" : "Consultation"} le {showDateTime(l.at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
