/* Textes communs du site public : menu, pied de page, titres et descriptions pour les moteurs de recherche. */
import { PLANS } from "@/lib/payments/plans";

export interface Lien {
  libelle: string;
  href: string;
}

export const MENU: { liens: Lien[]; connexion: Lien; action: Lien; ouvrir: string; fermer: string } = {
  liens: [
    { libelle: "Accueil", href: "/" },
    { libelle: "Packs", href: "/packs" },
    { libelle: "Comment ça marche", href: "/guide" },
    { libelle: "Webinaires", href: "/evenements" },
    { libelle: "Qui sommes-nous", href: "/about" },
    { libelle: "Contact", href: "/contact" },
  ],
  connexion: { libelle: "Connexion", href: "/signin" },
  action: { libelle: "Créer mon compte", href: "/signup" },
  ouvrir: "Ouvrir le menu",
  fermer: "Fermer le menu",
};

export const PIED_DE_PAGE = {
  phrase: "Voyez clair dans votre commerce.",
  // Les liens du menu, sauf l'accueil (le logo y mène) : une adresse se change dans MENU, à un seul endroit.
  liens: MENU.liens.filter((lien) => lien.href !== "/"),
  gestionnaire: {
    libelle: "Espace gestionnaire",
    texte: "Réservé à l'équipe ELMES-TEKA. Recevez votre lien de connexion par e-mail.",
    fermer: "Fermer",
  },
  droits: "© 2026 ELMES",
  origine: "Conçu au Congo",
};

export const SEO = {
  accueil: {
    title: "ELMES-TEKA : voyez clair dans votre commerce",
    description: "Ventes, stock et dépenses de votre boutique sur votre téléphone, en dollars et en francs. Pour les commerçants congolais.",
  },
  packs: {
    title: "Packs et prix | ELMES-TEKA",
    description: `${PLANS.STARTER.name}, ${PLANS.BUSINESS.name} ou ${PLANS.PREMIUM.name} : à partir de ${PLANS.STARTER.annualUsd} USD par an. Trouvez le pack de votre commerce.`,
  },
  guide: {
    title: "Comment ça marche | ELMES-TEKA",
    description: "Créer son compte, ajouter ses articles, vendre et suivre sa boutique : les étapes pour le patron et le vendeur.",
  },
  webinaires: {
    title: "Webinaires | ELMES-TEKA",
    description: "Une heure en ligne pour voir comment suivre vos ventes, votre stock et vos dépenses. Demandez votre invitation.",
  },
  aPropos: {
    title: "Qui sommes-nous | ELMES-TEKA",
    description: "L'histoire d'ELMES-TEKA, née au marché à Kinshasa, et de l'entreprise ELMES.",
  },
  contact: {
    title: "Contact | ELMES-TEKA",
    description: "Joignez l'équipe ELMES-TEKA à Kinshasa par WhatsApp, téléphone ou message.",
  },
};
