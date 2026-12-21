// Prospects IMF (EN_ATTENTE, sans compte) + partenaire fictif de démonstration (ACTIF, avec compte de test).
// Ne touche que les collections `partners` et `partneraccounts`. N'affiche jamais MONGO_URI ni le mot de passe.
import { readFileSync, writeFileSync, appendFileSync, existsSync } from "node:fs";
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";
import mongoose from "mongoose";

const scrypt = promisify(scryptCb);
const env = Object.fromEntries(readFileSync(new URL("../.env", import.meta.url), "utf8").split(/\r?\n/).map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"]*)"?\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
await mongoose.connect(env.MONGO_URI);
const partners = mongoose.connection.collection("partners");
const accounts = mongoose.connection.collection("partneraccounts");
const NOTE = "Profil public collecté le 21/12/2026 pour démonstration, institution non contactée, aucun accord.";
const src = (...u) => u;
const P = [
  { institutionName: "Guilgal (SM Guilgal SA)", type: "IMF", bccAgrement: "Supervisée par la BCC (numéro non vérifié)", website: "", headOffice: "", mission: "Institution de microfinance de niveau 3, créée en 2012 (d'abord coopérative d'épargne et de crédit), constituée en société anonyme.", targetClients: "Non vérifié", products: "Non vérifié", sources: src("https://www.gca-foundation.org/en/organisation/guilgal/", "https://www.mediacongo.net/publireportage-reportage-164065_smg_sa_publie_son_rapport_pilier_iii_2025_conformement_a_l_instruction_n_55_de_la_bcc.html") },
  { institutionName: "Advans Banque Congo", type: "BANQUE", bccAgrement: "Banque agréée BCC (numéro non vérifié)", website: "", headOffice: "Kinshasa", mission: "Banque commerciale offrant des services financiers adaptés aux micro, petites et moyennes entreprises en RDC.", targetClients: "Micro-entrepreneurs, TPE et PME", products: "Crédits professionnels en USD (dont Kimia pour petits commerçants, 100 à 2 000 USD, source ancienne), crédit PME, crédit moto, épargne.", sources: src("https://www.financialafrik.com/2020/03/13/rdc-proparco-accorde-3-millions-usd-a-advans-bank-pour-booster-le-secteur-prive/", "https://en.wikipedia.org/wiki/Advans_Banque_Congo") },
  { institutionName: "MICROPOP SA (Microfinance Populaire)", type: "IMF", bccAgrement: "à vérifier", website: "", headOffice: "Kinshasa, Matonge (Kalamu)", mission: "Société de microfinance implantée à Kinshasa, avec une agence à Lubumbashi (2024).", targetClients: "Non vérifié", products: "Non vérifié", sources: src("https://www.mediacongo.net/emploi-societe-37767.html") },
  { institutionName: "FINCA RDC", type: "IMF", bccAgrement: "à vérifier", website: "https://finca.org/en-ca/locations/africa/dr-congo", headOffice: "Kinshasa", mission: "Services financiers (crédit, épargne, transfert d'argent) dans le pays ; portefeuille d'environ 104,5 M USD fin 2024.", targetClients: "Micro-entrepreneurs, groupes, femmes entrepreneures, PME", products: "Crédit de groupe (Village Banking), petit groupe, crédit individuel ; ligne JustePourElle de 50 à 100 000 USD sur 4 à 24 mois.", sources: src("https://www.financialafrik.com/2025/05/05/finca-rdc-enregistre-un-portefeuille-de-credit-de-plus-de-100-millions-usd-en-2024/", "https://www.mediacongo.net/publireportage-reportage-84348_finca_rdc_lance_son_nouveau_produit_justepourelle.html") },
  { institutionName: "VisionFund RDC (VisionFund by AfriCap)", type: "IMF", bccAgrement: "à vérifier", website: "", headOffice: "Kinshasa", mission: "Élargir l'accès aux services financiers des populations mal servies par les banques ; nouvel actionnaire de référence AfriCap.", targetClients: "Familles et micro-entrepreneurs de Kinshasa", products: "Prêts, épargne, microassurance (montants non vérifiés).", sources: src("https://acp.cd/economie/rdc-changement-dactionnaire-dans-une-institution-financiere-pour-renforcer-son-impact/", "https://www.bio-invest.be/en/investments/fpm-fonds-pour-linclusion-financiere-en-drc") },
  { institutionName: "SMICO SA (Société de Microcrédits Congolais)", type: "IMF", bccAgrement: "Agréée BCC en 2009 (numéro non vérifié)", website: "", headOffice: "Goma (Nord-Kivu)", mission: "Institution de microfinance, première autorisée à la bancassurance en RDC (2025), lanceur de SMICO Money.", targetClients: "Micro-entrepreneurs ; plus de 92 000 clients dans huit provinces", products: "Microcrédits, épargne, bancassurance, finance digitale (montants non vérifiés).", sources: src("https://diplomatie.belgium.be/fr/politique/themes-politiques/sous-la-loupe/pacifique-ndagano-un-microfinancier-succes-pour-les-petits-entrepreneurs-au-congo", "https://actualite.cd/2025/09/27/rdc-smico-sa-lance-smico-money-la-solution-de-finance-digitale-simple-et-inclusive") },
  { institutionName: "Hekima", type: "IMF", bccAgrement: "Autorisée à collecter l'épargne publique (numéro non vérifié)", website: "", headOffice: "Goma (agences à Bukavu et Kavumu)", mission: "Créée en 2003 par World Relief pour servir les personnes pauvres économiquement actives.", targetClients: "Femmes du petit commerce, petits groupes", products: "Crédits de petits groupes, village banking, crédits de groupe et agricoles (montants non vérifiés).", sources: src("https://www.gca-foundation.org/en/organisation/hekima/", "https://kiva.org/blog/welcome-new-congolese-partner-hekima") },
];
const ids = { prospects: [], demo: null, demoAccount: null };
const now = new Date();
for (const p of P) {
  const ex = await partners.findOne({ institutionName: p.institutionName });
  if (ex) { ids.prospects.push({ name: p.institutionName, id: ex._id.toString(), existed: true }); continue; }
  const r = await partners.insertOne({ ...p, contactName: "", contactEmail: "", contactPhone: "", status: "EN_ATTENTE", notes: NOTE, createdAt: now, updatedAt: now });
  ids.prospects.push({ name: p.institutionName, id: r.insertedId.toString() });
}
// Partenaire fictif de démonstration
const DEMO = "IMF Démo Kinshasa";
let demo = await partners.findOne({ institutionName: DEMO });
if (!demo) {
  const r = await partners.insertOne({ institutionName: DEMO, type: "IMF", bccAgrement: "Fictif (démonstration)", contactName: "Agent de crédit démo", contactEmail: "partenaire-demo@elmes-test.dev", contactPhone: "", status: "ACTIF", notes: "Partenaire FICTIF créé pour tester la chaîne de bout en bout. Aucune institution réelle.", website: "", headOffice: "Kinshasa (fictif)", mission: "Institution fictive de démonstration : examine les dossiers de financement partagés par les commerçants ELMES-TEKA.", targetClients: "Commerçants et TPE (démonstration)", products: "Microcrédit commerçant (démonstration, aucune offre réelle).", sources: [], createdAt: now, updatedAt: now });
  demo = { _id: r.insertedId };
}
ids.demo = demo._id.toString();
const email = "partenaire-demo@elmes-test.dev";
let acc = await accounts.findOne({ email });
if (!acc) {
  const pw = `Dm${randomBytes(9).toString("base64url")}7x`;
  const salt = randomBytes(16).toString("hex");
  const hash = (await scrypt(pw.normalize("NFKC"), salt, 64)).toString("hex");
  const matricule = `PAR-2026-${randomBytes(3).toString("hex").toUpperCase()}`;
  const r = await accounts.insertOne({ partnerId: demo._id, email, matricule, secure: `scrypt$${salt}$${hash}`, status: "ACTIVE", lastLoginAt: null, createdAt: now, updatedAt: now });
  ids.demoAccount = r.insertedId.toString();
  const f = new URL("../../journals/comptes-test.local.md", import.meta.url);
  appendFileSync(f, `${existsSync(f) ? "\n" : "# Comptes de test (local, hors dépôt)\n\n"}## Partenaire fictif « IMF Démo Kinshasa »\n- E-mail : ${email}\n- Matricule : ${matricule}\n- Mot de passe : ${pw}\n- Connexion : page /signin, puis redirection vers /partenaire\n`);
} else ids.demoAccount = acc._id.toString();
writeFileSync(new URL("../../journals/partenaires-ids.json", import.meta.url), JSON.stringify(ids, null, 2));
console.log(JSON.stringify(ids, null, 2));
await mongoose.disconnect();
