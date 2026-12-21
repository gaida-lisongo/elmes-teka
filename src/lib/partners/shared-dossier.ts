import { Types } from "mongoose";

import { buildCreditDossier, type AnalysisCurrency, type CreditDossier } from "@/lib/credit/analysis";
import { getHouseholdOf } from "@/lib/credit/dossier";
import { toDeclaredGuarantees, toHouseholdInput } from "@/lib/credit/household";
import { loadCreditInput } from "@/lib/credit/load";
import type { PartnerSession } from "@/lib/auth/partner-session";
import Annee from "@/lib/models/Annee";
import FinancingAccessLog from "@/lib/models/FinancingAccessLog";
import FinancingShare from "@/lib/models/FinancingShare";
import { Tenant } from "@/lib/models/User";
import connectToDb from "@/lib/utils/db";
import { ACCESS_DENIAL_MESSAGES, evaluateShareAccess, redactDossier, type ShareScope } from "./sharing";

/*
 * Lecture partenaire d'un dossier de tenant : SEUL chemin d'accès aux données d'un tenant pour un partenaire.
 * À chaque appel, côté serveur : session partenaire (fournie par l'appelant via requirePartnerSession),
 * consentement relu en base (ACCEPTÉ, non révoqué, non expiré, pour ce partenaire, ce tenant et cet exercice),
 * puis journalisation. Le tenantId vient du consentement, jamais du client.
 */

export type SharedAccess =
  | { ok: true; share: { id: string; tenantId: string; scopes: ShareScope[]; expiresAt: Date | null }; annee: { id: string; label: string; debut: Date; fin: Date }; tenantName: string }
  | { ok: false; message: string };

const label = (debut: Date, fin: Date) => (debut.getFullYear() === fin.getFullYear() ? `Exercice ${debut.getFullYear()}` : `Exercice ${debut.getFullYear()}-${fin.getFullYear()}`);

export async function authorizeSharedRead(partner: PartnerSession, shareId: string, anneeId: string): Promise<SharedAccess> {
  const denied = { ok: false as const, message: "Ce dossier n'est pas partagé avec votre institution." };
  if (!Types.ObjectId.isValid(shareId) || !Types.ObjectId.isValid(anneeId)) return denied;
  await connectToDb();
  // Le filtre partnerId est dans la requête : le consentement d'une autre institution n'est jamais chargé.
  const share = await FinancingShare.findOne({ _id: shareId, partnerId: partner.partnerId }).lean();
  if (!share) return denied;
  const decision = evaluateShareAccess(
    {
      partnerId: share.partnerId.toString(),
      tenantId: share.tenantId.toString(),
      status: share.status,
      anneeIds: share.anneeIds.map(String),
      scopes: share.scopes,
      expiresAt: share.expiresAt ?? null,
      revokedAt: share.revokedAt ?? null,
    },
    { partnerId: partner.partnerId, tenantId: share.tenantId.toString(), anneeId, now: new Date() },
  );
  if (!decision.allowed) return { ok: false, message: ACCESS_DENIAL_MESSAGES[decision.reason] };
  const [annee, tenant] = await Promise.all([
    Annee.findOne({ _id: anneeId, tenantId: share.tenantId }).select("_id debut fin").lean(),
    Tenant.findOne({ _id: share.tenantId, status: "ACTIVE" }).select("designation").lean(),
  ]);
  if (!annee || !tenant) return denied;
  return {
    ok: true,
    share: { id: share._id.toString(), tenantId: share.tenantId.toString(), scopes: decision.scopes, expiresAt: share.expiresAt ?? null },
    annee: { id: annee._id.toString(), label: label(annee.debut, annee.fin), debut: annee.debut, fin: annee.fin },
    tenantName: tenant.designation,
  };
}

export type SharedDossierResult =
  | { ok: true; dossier: CreditDossier; scopes: ShareScope[]; tenantName: string; annee: { id: string; label: string }; expiresAt: string | null }
  | { ok: false; message: string };

/** Autorise, calcule le dossier de l'exercice, masque ce qui n'est pas consenti et journalise l'accès. */
export async function loadSharedDossier(
  partner: PartnerSession,
  shareId: string,
  anneeId: string,
  opts: { currency: AnalysisCurrency; usdCdfRate: number; action?: "CONSULTATION" | "EXPORT_PDF" },
): Promise<SharedDossierResult> {
  const access = await authorizeSharedRead(partner, shareId, anneeId);
  if (!access.ok) return access;
  const { tenantId } = access.share;
  const stored = await getHouseholdOf(tenantId);
  // Exercice clos : on se place à sa date de fin ; exercice en cours : à aujourd'hui.
  const referenceDate = new Date(Math.min(Date.now(), access.annee.fin.getTime()));
  const input = await loadCreditInput(tenantId, {
    usdCdfRate: opts.usdCdfRate,
    currency: opts.currency,
    referenceDate,
    household: toHouseholdInput(stored, opts.currency, opts.usdCdfRate),
    declaredGuarantees: toDeclaredGuarantees(stored, opts.currency, opts.usdCdfRate),
  });
  const dossier = redactDossier(buildCreditDossier(input), access.share.scopes);
  await FinancingAccessLog.create({
    tenantId,
    partnerId: partner.partnerId,
    shareId: access.share.id,
    anneeId,
    accountId: partner.accountId,
    action: opts.action ?? "CONSULTATION",
    partnerName: partner.institutionName,
    at: new Date(),
  });
  return {
    ok: true,
    dossier,
    scopes: access.share.scopes,
    tenantName: access.tenantName,
    annee: { id: access.annee.id, label: access.annee.label },
    expiresAt: access.share.expiresAt?.toISOString() ?? null,
  };
}
