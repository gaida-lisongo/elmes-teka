/*
 * Types et totaux des écrans animés. AUCUNE donnée ici : tout vient de DEMO (content/site/accueil.ts).
 * Les totaux sont calculés, pour que la même vente se retrouve au tableau de bord, dans le mois, puis dans le dossier.
 *
 * La journée racontée est la dernière de novembre : le vrai dossier ne retient que des mois complets,
 * donc une vente n'y entre qu'une fois son mois terminé.
 */
import { DEMO } from "@/content/site/accueil";

export type Devise = "USD" | "CDF";
export type ChoixDevise = Devise | "ALL";
export type Montants = Partial<Record<Devise, number>>;

export interface Article {
  nom: string;
  code: string;
  prix: number;
  stock: number;
}

export interface Jour {
  ventes: Montants;
  nombreVentes: number;
  depenses: Montants;
  nombreDepenses: number;
}

/** « Client : Mme Nzuzi » → « Mme Nzuzi ». */
const nomSeul = (texte: string) => texte.replace(/^.*?:\s*/, "");

export const BOUTIQUE = DEMO.boutiques[0].nom;
export const VENDEUR = nomSeul(DEMO.depense.vendeur);
export const CLIENTE = { nom: nomSeul(DEMO.vente.client), detail: "Cliente" };
export const ARTICLES: Article[] = DEMO.vente.articles.map(({ nom, code, prixCdf, stock }) => ({ nom, code, prix: prixCdf, stock }));

export const VENTE = { reference: DEMO.vente.reference, heure: DEMO.vente.heure, montant: ARTICLES[0].prix, devise: "CDF" as Devise };
export const DEPENSE = { reference: DEMO.depense.reference, montant: DEMO.depense.montantCdf, devise: "CDF" as Devise };

export const plus = (m: Montants, devise: Devise, montant: number): Montants => ({ ...m, [devise]: (m[devise] ?? 0) + montant });
export const moins = (a: Montants, b: Montants): Montants => ({ USD: (a.USD ?? 0) - (b.USD ?? 0), CDF: (a.CDF ?? 0) - (b.CDF ?? 0) });

/** Garde les devises choisies, jamais additionnées. */
export const selon = (m: Montants, choix: ChoixDevise): Montants => (choix === "ALL" ? m : { [choix]: m[choix] ?? 0 });

const { soir } = DEMO;
/** Le soir : la vente est notée et la dépense approuvée. */
export const JOUR_SOIR: Jour = {
  ventes: { USD: soir.usd.ventes, CDF: soir.cdf.ventes },
  nombreVentes: soir.nombreVentes,
  depenses: { USD: soir.usd.depenses, CDF: soir.cdf.depenses },
  nombreDepenses: soir.nombreDepenses,
};

/** La même journée, avant la vente et avant la dépense. */
export const JOUR_AVANT: Jour = {
  ventes: plus(JOUR_SOIR.ventes, VENTE.devise, -VENTE.montant),
  nombreVentes: JOUR_SOIR.nombreVentes - 1,
  depenses: plus(JOUR_SOIR.depenses, DEPENSE.devise, -DEPENSE.montant),
  nombreDepenses: JOUR_SOIR.nombreDepenses - 1,
};

export const MOIS = { noms: DEMO.mois.noms, USD: DEMO.mois.usd, CDF: DEMO.mois.cdf };

/** La boutique du parcours reprend les chiffres du soir. */
export const BOUTIQUES = DEMO.boutiques.map((b, i) => ({
  nom: b.nom,
  ventes: i === 0 ? JOUR_SOIR.nombreVentes : b.ventes,
  montant: i === 0 ? (JOUR_SOIR.ventes.CDF ?? 0) : b.montantCdf,
  vendeurs: b.vendeurs,
}));

const moyenne = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;

/**
 * Dossier en francs, avec les règles affichées par la page Financement : CA retenu = la plus petite des deux moyennes
 * (3 derniers mois, tous les mois) ; capacité = 50 % du revenu disponible ; échéance constante.
 */
function calculerDossier() {
  const { tauxChange, partAchats, charges, menage, mois, interet } = DEMO.financement;
  const parMois = MOIS.CDF.map((cdf, i) => cdf + MOIS.USD[i] * tauxChange);
  const ca = Math.round(Math.min(moyenne(parMois.slice(-3)), moyenne(parMois)));
  const cmv = Math.round(ca * partAchats);
  const marge = ca - cmv;
  const revenu = marge - charges - menage;
  const capacite = Math.round(revenu / 2);
  const montant = Math.round((capacite * (1 - (1 + interet) ** -mois)) / interet);
  const taux = (interet * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  return { ca, cmv, marge, charges, menage, revenu, capacite, mois, taux, montant };
}
export const DOSSIER = calculerDossier();

/* ---------- Le parcours, de l'inscription à la clôture ---------- */

export const PARCOURS = DEMO.parcours;

const somme = (v: number[]) => v.reduce((s, x) => s + x, 0);

/** Exercice à la date du parcours : la vente et la dépense racontées sont comptées. */
function calculerExercice() {
  const { tauxChange, charges, mois } = DEMO.financement;
  const { nombreVentes, nombreDepenses, chargesUsd } = PARCOURS.exercice;
  const recettes: Montants = { USD: somme(MOIS.USD), CDF: somme(MOIS.CDF) };
  const depenses: Montants = { USD: chargesUsd, CDF: charges * mois - chargesUsd * tauxChange };
  return { recettes, charges: depenses, resultat: moins(recettes, depenses), nombreVentes, nombreDepenses };
}
export const EXERCICE = calculerExercice();

/** Prix d'achat du premier article : la même part que dans le dossier. */
export const PRIX_ACHAT = Math.round(ARTICLES[0].prix * DEMO.financement.partAchats);

const { liquidites, bien, capital, retrait } = PARCOURS;
const entrees = somme(liquidites.filter((l) => l.montantCdf > 0).map((l) => l.montantCdf));
const sorties = -somme(liquidites.filter((l) => l.montantCdf < 0).map((l) => l.montantCdf));
export const TRESORERIE = { entrees, sorties, solde: entrees - sorties, fonds: capital - retrait };

/** Amortissement linéaire, comme l'application (lib/business/rules.ts), au 30 novembre. */
const anneesEcoulees = (Date.UTC(2026, 10, 30) - Date.parse(bien.date)) / (365.25 * 86_400_000);
const amortissement = Math.round((bien.montantCdf / bien.annees) * anneesEcoulees);
export const BIEN = { ...bien, amortissement, valeurNette: bien.montantCdf - amortissement };

/** Écritures du journal, par type. */
export const ECRITURES = [
  ["Ventes", EXERCICE.nombreVentes],
  ["Dépenses", EXERCICE.nombreDepenses],
  ["Liquidités", liquidites.length],
  ["Créances", 1],
  ["Dettes", 1],
  ["Fonds", 2],
] as const;
export const TOTAL_ECRITURES = somme(ECRITURES.map(([, n]) => n));

export const CLIENTS_CONCERNES = PARCOURS.clients.filter((c) => c.commandes >= PARCOURS.promotion.seuil);

/** Même règle que l'application (lib/stocks/types.ts, sans seuil fixé). */
export const niveau = (quantite: number) =>
  quantite === 0 ? ({ ton: "erreur", nom: "Rupture" } as const) : quantite <= 5 ? ({ ton: "attente", nom: "Stock faible" } as const) : ({ ton: "succes", nom: "Suffisant" } as const);
