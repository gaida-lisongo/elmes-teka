"use server";

import { isPlan, type Plan } from "@/lib/payments/plans";

import { randomBytes, scrypt as callbackScrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Types } from "mongoose";
import { headers } from "next/headers";
import { v4 as uuidv4 } from "uuid";

import { deleteCloudinaryAsset } from "@/actions/cloudinary.actions";
import { createSessionCookie, deleteSession, getSession } from "@/lib/auth/session";
import { LOGIN_BLOCKED_MESSAGE, clientIp, takeLoginAttempt, type LoginAttempt } from "@/lib/auth/login-throttle";
import { loginPartner } from "@/lib/auth/partner-login";
import { clearPartnerSession } from "@/lib/auth/partner-session";
import connectToDb from "@/lib/utils/db";
import {
  Saler,
  Tenant,
  User,
  type AccountStatus,
  type TenantType,
} from "@/lib/models/User";
import Store from "@/lib/models/Store";
import Annee from "@/lib/models/Annee";
import { ensureReferralCode, findUsablePromo, normalizeCode } from "@/lib/payments/pricing";
import { getMetaRequestContext } from "@/lib/meta/request-context";
import { scheduleRegistration } from "@/lib/events/conversion";

const scrypt = promisify(callbackScrypt);
const GENERIC_LOGIN_ERROR = "Identifiant ou mot de passe incorrect.";

type AccountType = "TENANT" | "SALER";

export type ActionResponse<T = undefined> =
  | { success: true; message: string; data: T }
  | { success: false; message: string; errors?: Record<string, string> };

export interface CreateTenantAccountInput {
  preferredPlan?: Plan;
  pseudo: string;
  telephone: string;
  email: string;
  password: string;
  passwordConfirmation?: string;
  photo?: string | null;
  designation: string;
  logo?: string | null;
  type?: TenantType;
  description?: Array<{ title: string; content: string }>;
  documents?: Array<{ title: string; url: string }>;
  uploadedPublicIds?: string[];
  /** Code de parrainage d'un tenant ou code promo plateforme (optionnel) */
  code?: string;
}

export interface LoginInput {
  identifier: string;
  password: string;
  userId?: string;
}

export interface UserSearchResult {
  id: string;
  pseudo: string;
  telephone: string;
  email: string;
  accountType: AccountType | null;
  status: AccountStatus;
}

export interface AuthenticationResult {
  redirectTo: string;
  accountType: AccountType | "PARTNER";
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizeTelephone(telephone: string): string {
  return telephone.replace(/[^\d+]/g, "").trim();
}

function normalizeIdentifier(identifier: string): string {
  return identifier.trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function validatePassword(password: string): string | null {
  if (password.length < 8) return "Le mot de passe doit contenir au moins 8 caracteres.";
  if (!/[A-Z]/.test(password)) return "Le mot de passe doit contenir une lettre majuscule.";
  if (!/[a-z]/.test(password)) return "Le mot de passe doit contenir une lettre minuscule.";
  if (!/\d/.test(password)) return "Le mot de passe doit contenir un chiffre.";
  return null;
}

async function hashPassword(password: string): Promise<string> {
  const normalizedPassword = password.normalize("NFKC");
  const salt = randomBytes(16).toString("hex");
  const derivedKey = (await scrypt(normalizedPassword, salt, 64)) as Buffer;

  return `scrypt$${salt}$${derivedKey.toString("hex")}`;
}

async function verifyPassword(password: string, storedPassword: string): Promise<boolean> {
  try {
    const [algorithm, salt, storedHash] = storedPassword.split("$");

    if (algorithm !== "scrypt" || !salt || !storedHash) {
      return false;
    }

    const storedHashBuffer = Buffer.from(storedHash, "hex");
    const derivedKey = (await scrypt(
      password.normalize("NFKC"),
      salt,
      storedHashBuffer.length
    )) as Buffer;

    return (
      derivedKey.length === storedHashBuffer.length &&
      timingSafeEqual(derivedKey, storedHashBuffer)
    );
  } catch {
    return false;
  }
}

async function generateUniqueMatricule(prefix: "TEN" | "SAL"): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const matricule = `${prefix}-${new Date().getFullYear()}-${randomBytes(4)
      .toString("hex")
      .toUpperCase()}`;

    if (!(await User.exists({ matricule }))) {
      return matricule;
    }
  }

  throw new Error("matricule_unique_failed");
}

async function generateUniqueTenantReference(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const nRef = `REF-${randomBytes(5).toString("hex").toUpperCase()}`;

    if (!(await Tenant.exists({ nRef }))) {
      return nRef;
    }
  }

  throw new Error("tenant_reference_unique_failed");
}

async function generateUniqueSlug(designation: string): Promise<string> {
  const baseSlug = slugify(designation) || `tenant-${randomBytes(3).toString("hex")}`;
  let generatedSlug = baseSlug;
  let suffix = 1;

  while (await Tenant.exists({ slug: generatedSlug })) {
    generatedSlug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  return generatedSlug;
}

function generateApiCredentials(): { apiKey: string; apiSecret: string } {
  return {
    apiKey: `pk_${uuidv4().replaceAll("-", "")}`,
    apiSecret: `sk_${randomBytes(32).toString("hex")}`,
  };
}

function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!name || !domain) return email;
  return `${name.slice(0, 2)}***@${domain}`;
}

function maskTelephone(telephone: string): string {
  if (telephone.length <= 4) return telephone;
  return `${telephone.slice(0, 3)}***${telephone.slice(-2)}`;
}

async function detectAccount(userId: Types.ObjectId): Promise<{
  accountType: AccountType | null;
  tenantId?: string;
  salerId?: string;
  storeId?: string;
  status?: AccountStatus;
}> {
  const tenant = await Tenant.findOne({ userId }).select("_id status").lean();

  if (tenant) {
    return {
      accountType: "TENANT",
      tenantId: tenant._id.toString(),
      status: tenant.status,
    };
  }

  const saler = await Saler.findOne({ userId }).select("_id storeId status").lean();

  if (saler) {
    const store = await Store.findById(saler.storeId).select("_id tenantId").lean();

    if (!store?.tenantId) {
      return { accountType: null };
    }

    const tenant = await Tenant.findById(store.tenantId).select("_id status").lean();

    if (!tenant) {
      return { accountType: null };
    }

    return {
      accountType: "SALER",
      tenantId: tenant._id.toString(),
      salerId: saler._id.toString(),
      storeId: saler?.storeId ? saler?.storeId.toString() : '',
      status: tenant.status === "ACTIVE" ? saler.status : tenant.status,
    };
  }

  return { accountType: null };
}

async function cleanupUploads(publicIds?: string[]): Promise<void> {
  if (!publicIds?.length) return;

  await Promise.allSettled(publicIds.map((publicId) => deleteCloudinaryAsset(publicId)));
}

export async function searchUsers(query: string): Promise<ActionResponse<UserSearchResult[]>> {
  try {
    const normalizedQuery = normalizeIdentifier(query);

    if (normalizedQuery.length < 2) {
      return { success: true, message: "Recherche trop courte.", data: [] };
    }

    await connectToDb();

    const escapedQuery = escapeRegExp(normalizedQuery.slice(0, 80));
    const telephoneQuery = normalizeTelephone(normalizedQuery);
    const orConditions: Record<string, unknown>[] = [
      { pseudo: { $regex: escapedQuery, $options: "i" } },
      { email: { $regex: escapedQuery, $options: "i" } },
    ];

    if (telephoneQuery.length >= 2) {
      orConditions.push({ telephone: { $regex: escapeRegExp(telephoneQuery), $options: "i" } });
    }

    const users = await User.find({ $or: orConditions })
      .select("_id pseudo telephone email status")
      .limit(8)
      .lean();

    const data = await Promise.all(
      users.map(async (user) => {
        const account = await detectAccount(user._id);

        return {
          id: user._id.toString(),
          pseudo: user.pseudo,
          telephone: maskTelephone(user.telephone),
          email: maskEmail(user.email),
          accountType: account.accountType,
          status: user.status,
        };
      })
    );

    return { success: true, message: "Recherche effectuée.", data };
  } catch (error) {
    console.error("SEARCH_USERS_ERROR", error);
    return { success: false, message: "Impossible de rechercher les utilisateurs." };
  }
}

export async function checkTenantIdentityAvailability(input: {
  email: string;
  telephone: string;
}): Promise<ActionResponse<null>> {
  try {
    await connectToDb();

    const email = normalizeEmail(input.email || "");
    const telephone = normalizeTelephone(input.telephone || "");

    if (!email || !telephone) {
      return {
        success: false,
        message: "Certaines informations sont invalides.",
      };
    }

    const existingUser = await User.findOne({ $or: [{ email }, { telephone }] })
      .select("_id")
      .lean();

    if (existingUser) {
      return {
        success: false,
        message: "Impossible de créer le compte avec ces informations.",
      };
    }

    return {
      success: true,
      message: "Informations disponibles.",
      data: null,
    };
  } catch (error) {
    console.error("CHECK_TENANT_IDENTITY_AVAILABILITY_ERROR", error);
    return {
      success: false,
      message: "Impossible de vérifier ces informations.",
    };
  }
}

export async function createTenantAccount(
  input: CreateTenantAccountInput
): Promise<ActionResponse<{ userId: string; tenantId: string; redirectTo: string; metaEventId: string }>> {
  let createdUserId: Types.ObjectId | null = null;
  let createdTenantId: Types.ObjectId | null = null;

  try {
    await connectToDb();

    if (input.preferredPlan !== undefined && !isPlan(input.preferredPlan)) return { success: false, message: "Formule invalide." };
    const pseudo = input.pseudo.trim();
    const telephone = normalizeTelephone(input.telephone);
    const email = normalizeEmail(input.email);
    const password = input.password || "";
    const designation = input.designation.trim();
    const description = (input.description || []).filter(
      (item) => item.title.trim() && item.content.trim()
    );
    const documents = (input.documents || []).filter(
      (document) => document.title.trim() && document.url.trim()
    );
    const errors: Record<string, string> = {};

    if (pseudo.length < 2) errors.pseudo = "Le pseudo doit contenir au moins 2 caracteres.";
    if (telephone.length < 8) errors.telephone = "Le numero de telephone est invalide.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "L'adresse e-mail est invalide.";
    if (designation.length < 2) errors.designation = "La designation est obligatoire.";
    if (!description.length) errors.description = "La presentation de l'entreprise est obligatoire.";
    if (input.passwordConfirmation !== undefined && password !== input.passwordConfirmation) {
      errors.passwordConfirmation = "La confirmation du mot de passe ne correspond pas.";
    }

    const passwordError = validatePassword(password);
    if (passwordError) errors.password = passwordError;

    /* Code saisi : parrainage d'un tenant existant, sinon code promo plateforme valide */
    const code = normalizeCode(input.code);
    let referredBy: Types.ObjectId | null = null;
    let signupPromoCode: string | null = null;
    if (code) {
      const parrain = await Tenant.findOne({ referralCode: code, status: "ACTIVE" }).select("_id").lean();
      if (parrain) {
        referredBy = parrain._id as Types.ObjectId;
      } else {
        const found = await findUsablePromo(code);
        if (found.promo) signupPromoCode = found.promo.code;
        else errors.code = "Code de parrainage ou code promo invalide.";
      }
    }

    if (Object.keys(errors).length > 0) {
      await cleanupUploads(input.uploadedPublicIds);
      return { success: false, message: "Certaines informations sont invalides.", errors };
    }

    const existingUser = await User.findOne({ $or: [{ email }, { telephone }] })
      .select("_id")
      .lean();

    if (existingUser) {
      await cleanupUploads(input.uploadedPublicIds);
      return {
        success: false,
        message: "Impossible de créer le compte avec ces informations.",
      };
    }

    const matricule = await generateUniqueMatricule("TEN");
    const nRef = await generateUniqueTenantReference();
    const slug = await generateUniqueSlug(designation);
    const secure = await hashPassword(password);
    const { apiKey, apiSecret } = generateApiCredentials();
    const marketing = await getMetaRequestContext();

    const user = await User.create({
      pseudo,
      telephone,
      email,
      secure,
      matricule,
      status: "ACTIVE",
      boutique: null,
      photo: input.photo || null,
    });

    createdUserId = user._id as Types.ObjectId;

    const tenant = await Tenant.create({
      userId: user._id,
      storesId: [],
      apiKey,
      apiSecret,
      slug,
      designation,
      logo: input.logo || null,
      description,
      documents,
      status: "ACTIVE",
      type: input.type || "COMPANY",
      email,
      telephone,
      nRef,
      referredBy,
      signupPromoCode,
      preferredPlan: input.preferredPlan ?? "STARTER",
      marketing,
    });

    createdTenantId = tenant._id as Types.ObjectId;
    await ensureReferralCode(tenant._id.toString());

    await createSessionCookie({
      userId: user._id.toString(),
      accountType: "TENANT",
      tenantId: tenant._id.toString(),
    });

    // Après l'écriture en base : CompleteRegistration côté serveur, dédoublonné avec le pixel.
    const metaEventId = `signup-${tenant._id.toString()}`;
    scheduleRegistration({ tenantId: tenant._id.toString(), eventId: metaEventId, plan: input.preferredPlan ?? "STARTER" });

    return {
      success: true,
      message: "Le compte entrepreneur a été créé.",
      data: {
        userId: user._id.toString(),
        tenantId: tenant._id.toString(),
        redirectTo: "/onboarding",
        metaEventId,
      },
    };
  } catch (error) {
    console.error("CREATE_TENANT_ACCOUNT_ERROR", error);

    if (createdTenantId) {
      await Tenant.deleteOne({ _id: createdTenantId });
    }

    if (createdUserId) {
      await User.deleteOne({ _id: createdUserId });
    }

    await cleanupUploads(input.uploadedPublicIds);

    return {
      success: false,
      message: "Impossible de créer le compte entrepreneur.",
    };
  }
}

export async function authenticateUser(
  input: LoginInput
): Promise<ActionResponse<AuthenticationResult>> {
  let attempt: LoginAttempt | null = null;

  try {
    const identifier = normalizeIdentifier(input.identifier || "");
    const password = input.password || "";

    if (!identifier || !password) {
      return { success: false, message: GENERIC_LOGIN_ERROR };
    }

    // Avant toute lecture du compte : un seul point de passage pour tenant, vendeur et partenaire.
    attempt = await takeLoginAttempt(
      input.userId ? [identifier, `compte:${input.userId}`] : [identifier],
      clientIp(await headers()),
    );
    if (!attempt) return { success: false, message: LOGIN_BLOCKED_MESSAGE };

    await connectToDb();

    const query = input.userId && Types.ObjectId.isValid(input.userId)
      ? { _id: input.userId }
      : {
          $or: [
            { pseudo: identifier },
            { telephone: normalizeTelephone(identifier) },
            { email: normalizeEmail(identifier) },
            { matricule: identifier.toUpperCase() },
          ],
        };

    const user = await User.findOne(query)
      .select("+secure _id pseudo telephone email matricule status")
      .lean();

    if (!user) {
      // Aucun compte tenant / vendeur : peut-être un partenaire (IF/IMF), avec sa propre session.
      if (!input.userId && (await loginPartner(identifier, password))) {
        await attempt.succeed();
        return { success: true, message: "Connexion réussie.", data: { redirectTo: "/partenaire", accountType: "PARTNER" } };
      }
      return { success: false, message: GENERIC_LOGIN_ERROR };
    }

    if (user.status !== "ACTIVE") {
      console.warn("AUTHENTICATE_USER_REJECTED", { reason: "user_missing_or_inactive" });
      return { success: false, message: GENERIC_LOGIN_ERROR };
    }

    const passwordIsValid = await verifyPassword(password, user.secure as string);

    if (!passwordIsValid) {
      console.warn("AUTHENTICATE_USER_REJECTED", { reason: "bad_password", userId: user._id.toString() });
      return { success: false, message: GENERIC_LOGIN_ERROR };
    }

    const account = await detectAccount(user._id);

    if (!account.accountType || account.status !== "ACTIVE") {
      console.warn("AUTHENTICATE_USER_REJECTED", { reason: "profile_missing_or_inactive", userId: user._id.toString() });
      return { success: false, message: GENERIC_LOGIN_ERROR };
    }

    await createSessionCookie({
      userId: user._id.toString(),
      accountType: account.accountType,
      tenantId: account.tenantId,
      salerId: account.salerId,
      storeId: account.storeId,
    });
    await attempt.succeed();

    // Pour un tenant : onboarding tant que la configuration n'est pas terminée
    // et qu'aucun exercice actif et payé n'existe (comptes existants = terminés).
    let redirectTo = "/dashboard";
    if (account.accountType === "TENANT" && account.tenantId) {
      const [tenantDone, hasActiveAnnee] = await Promise.all([
        Tenant.exists({ _id: account.tenantId, onboardingCompletedAt: { $ne: null } }),
        Annee.exists({
          tenantId: account.tenantId,
          status: "ACTIVE",
          "provider.status": "PAID",
        }),
      ]);
      if (!tenantDone && !hasActiveAnnee) redirectTo = "/onboarding";
    }

    return {
      success: true,
      message: "Connexion réussie.",
      data: {
        redirectTo,
        accountType: account.accountType,
      },
    };
  } catch (error) {
    console.error("AUTHENTICATE_USER_ERROR", error);
    await attempt?.release();
    return { success: false, message: GENERIC_LOGIN_ERROR };
  }
}

export async function getCurrentSession() {
  return getSession();
}

/* =========================================================
   RÉCUPÉRATION DE COMPTE (sans email)
========================================================= */

export interface RecoverAccountInput {
  matricule: string;
  telephone: string;
  newEmail: string;
  newPassword: string;
  newPasswordConfirmation: string;
}

/**
 * Permet à un utilisateur de récupérer son compte via matricule + téléphone.
 * Met à jour l'email et le mot de passe du compte User + Tenant associé.
 */
export async function recoverAccount(
  input: RecoverAccountInput
): Promise<ActionResponse<null>> {
  try {
    await connectToDb();

    const matricule = (input.matricule ?? "").trim().toUpperCase();
    const telephone = normalizeTelephone(input.telephone ?? "");
    const newEmail = normalizeEmail(input.newEmail ?? "");
    const newPassword = input.newPassword ?? "";

    if (!matricule || !telephone || !newEmail || !newPassword) {
      return { success: false, message: "Tous les champs sont obligatoires." };
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      return { success: false, message: "L'adresse e-mail est invalide." };
    }

    if (input.newPassword !== input.newPasswordConfirmation) {
      return { success: false, message: "La confirmation du mot de passe ne correspond pas." };
    }

    const passwordError = validatePassword(newPassword);
    if (passwordError) return { success: false, message: passwordError };

    // Vérification d'identité : matricule ET téléphone doivent correspondre
    const user = await User.findOne({ matricule, telephone })
      .select("_id email status")
      .lean();

    if (!user || user.status !== "ACTIVE") {
      return { success: false, message: "Aucun compte actif ne correspond à ces informations." };
    }

    // L'email doit être disponible (sauf si c'est le même)
    if (user.email !== newEmail) {
      const emailTaken = await User.exists({ email: newEmail, _id: { $ne: user._id } }).lean();
      if (emailTaken) {
        return { success: false, message: "Cette adresse e-mail est déjà utilisée par un autre compte." };
      }
    }

    const newSecure = await hashPassword(newPassword);

    await User.updateOne(
      { _id: user._id },
      { $set: { email: newEmail, secure: newSecure } }
    );

    // Synchroniser l'email sur le profil Tenant si applicable
    const tenant = await Tenant.findOne({ userId: user._id }).select("_id").lean();
    if (tenant) {
      await Tenant.updateOne({ _id: tenant._id }, { $set: { email: newEmail } });
    }

    return { success: true, message: "Compte récupéré avec succès. Vous pouvez maintenant vous connecter.", data: null };
  } catch (error) {
    console.error("RECOVER_ACCOUNT_ERROR", error);
    return { success: false, message: "La récupération a échoué. Réessayez." };
  }
}

export async function logoutUser(): Promise<ActionResponse<null>> {
  try {
    await deleteSession();
    await clearPartnerSession();
    return { success: true, message: "Déconnexion réussie.", data: null };
  } catch (error) {
    console.error("LOGOUT_USER_ERROR", error);
    return { success: false, message: "Impossible de fermer la session." };
  }
}
