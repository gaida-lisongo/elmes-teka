import crypto from "node:crypto";
import { cookies } from "next/headers";
import { Types } from "mongoose";

import { getSessionSecret } from "@/lib/auth/session";
import Partner from "@/lib/models/Partner";
import PartnerAccount from "@/lib/models/PartnerAccount";
import connectToDb from "@/lib/utils/db";

/*
 * Session du PARTENAIRE (IF/IMF) : cookie signé HMAC distinct de celui des tenants et vendeurs.
 * Un cookie partenaire n'ouvre jamais l'espace tenant, et inversement. À chaque requête, le
 * compte et l'institution sont relus en base (ACTIVE / ACTIF) : suspendre un partenaire coupe l'accès.
 */

const PARTNER_COOKIE = "elmes_partner_session";
const PARTNER_SESSION_SECONDS = 60 * 60 * 12;

interface PartnerPayload {
  accountId: string;
  partnerId: string;
  issuedAt: number;
  expiresAt: number;
}

export interface PartnerSession {
  accountId: string;
  partnerId: string;
  institutionName: string;
  email: string;
}

const sign = (value: string) =>
  crypto.createHmac("sha256", getSessionSecret()).update(`partner-session:${value}`).digest("base64url");

export function signPartnerToken(payload: PartnerPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function verifyPartnerToken(token: string, now = Date.now()): PartnerPayload | null {
  try {
    const [encoded, signature, extra] = token.split(".");
    if (!encoded || !signature || extra !== undefined) return null;
    const expected = Buffer.from(sign(encoded));
    const supplied = Buffer.from(signature);
    if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) return null;
    const p = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as PartnerPayload;
    if (!Types.ObjectId.isValid(p.accountId) || !Types.ObjectId.isValid(p.partnerId)) return null;
    if (!Number.isFinite(p.expiresAt) || p.expiresAt <= now || p.issuedAt > now + 60_000) return null;
    return p;
  } catch {
    return null;
  }
}

export async function createPartnerSessionCookie(accountId: string, partnerId: string): Promise<void> {
  const issuedAt = Date.now();
  const token = signPartnerToken({ accountId, partnerId, issuedAt, expiresAt: issuedAt + PARTNER_SESSION_SECONDS * 1000 });
  const store = await cookies();
  store.set(PARTNER_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: PARTNER_SESSION_SECONDS,
  });
}

export async function clearPartnerSession(): Promise<void> {
  const store = await cookies();
  store.delete(PARTNER_COOKIE);
}

/** Session partenaire valide ET compte + institution actifs en base, sinon null. */
export async function getPartnerSession(): Promise<PartnerSession | null> {
  const store = await cookies();
  const token = store.get(PARTNER_COOKIE)?.value;
  if (!token) return null;
  const payload = verifyPartnerToken(token);
  if (!payload) return null;
  await connectToDb();
  const account = await PartnerAccount.findOne({ _id: payload.accountId, partnerId: payload.partnerId, status: "ACTIVE" })
    .select("_id partnerId email")
    .lean();
  if (!account) return null;
  const partner = await Partner.findOne({ _id: payload.partnerId, status: "ACTIF" }).select("_id institutionName").lean();
  if (!partner) return null;
  return {
    accountId: account._id.toString(),
    partnerId: partner._id.toString(),
    institutionName: partner.institutionName,
    email: account.email,
  };
}

/** Pour les Server Actions et pages : lance SESSION_REQUIRED sans session partenaire valide. */
export async function requirePartnerSession(): Promise<PartnerSession> {
  const session = await getPartnerSession();
  if (!session) throw new Error("PARTNER_SESSION_REQUIRED");
  return session;
}
