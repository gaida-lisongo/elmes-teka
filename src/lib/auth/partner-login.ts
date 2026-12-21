import Partner from "@/lib/models/Partner";
import PartnerAccount from "@/lib/models/PartnerAccount";
import { verifyPassword } from "@/lib/auth/password";
import { createPartnerSessionCookie } from "@/lib/auth/partner-session";

/** Hash fictif : on dépense le même temps de calcul quand le compte n'existe pas (pas de fuite par le délai). */
const DUMMY_HASH = "scrypt$00000000000000000000000000000000$" + "0".repeat(128);

/**
 * Connexion d'un partenaire (e-mail ou matricule + mot de passe). Retourne true et ouvre la session
 * partenaire seulement si le compte ET l'institution sont actifs. Ne dit jamais pourquoi elle échoue.
 */
export async function loginPartner(identifier: string, password: string): Promise<boolean> {
  const id = identifier.trim();
  if (!id || !password) return false;
  const account = await PartnerAccount.findOne({ $or: [{ email: id.toLowerCase() }, { matricule: id.toUpperCase() }] })
    .select("+secure _id partnerId status")
    .lean();
  const valid = await verifyPassword(password, account?.secure ?? DUMMY_HASH);
  if (!account || !valid || account.status !== "ACTIVE") return false;
  const partner = await Partner.findOne({ _id: account.partnerId, status: "ACTIF" }).select("_id").lean();
  if (!partner) return false;
  await PartnerAccount.updateOne({ _id: account._id }, { $set: { lastLoginAt: new Date() } });
  await createPartnerSessionCookie(account._id.toString(), account.partnerId.toString());
  return true;
}
