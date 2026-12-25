/*
 * Textes et réglages d'affichage des pages « Comment ça marche » (/guide et /guide/[slug]).
 * Les fiches elles-mêmes (étapes, captures, questions) sont dans src/content/guide.ts.
 */

export const GUIDE_INTRO = {
  // \u2060 : le nom ne se coupe pas au tiret.
  titre: "Apprenez ELMES\u2060-\u2060TEKA pas à pas",
  coupe: "pas à",
  texte: "Chaque fonction a sa fiche : à quoi elle sert, où la trouver et quoi faire, étape par étape, avec de vraies captures.",
  bouton: "Commencer la formation",
  lien: "Voir toutes les fiches",
  chemin: "Démarrer en 6 étapes",
  cheminTexte: "Le chemin conseillé pour le premier jour.",
};

export const GUIDE_VIDEOS = {
  titre: "Regardez, puis faites pareil",
  coupe: "puis",
  texte: "Des vidéos courtes et sans son, enregistrées dans ELMES-TEKA. Touchez une image pour ouvrir la fiche et sa vidéo.",
};

export const GUIDE_FICHES = {
  titre: "Toutes les fiches",
  coupe: "les",
  texte: "Choisissez votre rôle pour ne garder que les fiches qui vous concernent.",
};

export const GUIDE_FIN = {
  titre: "Une question sur une fiche ?",
  coupe: "sur",
  texte: "Posez-la pendant un webinaire, ou écrivez à notre équipe.",
  bouton: { libelle: "Voir les webinaires", href: "/evenements" },
  lien: { libelle: "Nous contacter", href: "/contact" },
};

/** Début du second ton dans le titre de chaque fiche. */
export const COUPES: Record<string, string> = {
  "creer-son-compte": "entrepreneur",
  "exercice-et-abonnement": "et payer",
  "points-de-vente": "ses points",
  articles: "d'articles",
  agents: "(agents)",
  ventes: "et remettre",
  depenses: "une dépense",
  stocks: "les stocks",
  "clients-et-promotions": "clients",
  tresorerie: "liquidités",
  immobilisations: "immobilisations",
  "tableau-de-bord": "en temps",
  "comptabilite-et-cloture": "et clôture",
  "parrainage-et-codes-promo": "et codes",
};

/** Durée réelle des vidéos de public/guide/videos, en secondes (mesurée dans les fichiers). */
export const SECONDES: Record<string, number> = {
  exercice: 28,
  "points-de-vente": 29,
  article: 26,
  agents: 24,
  vente: 39,
  depense: 26,
  stock: 22,
  supervision: 23,
};

/** Taille des captures de public/guide/shots, sauf exception. */
export const CAPTURE = { largeur: 1366, hauteur: 860 };
export const CAPTURES_AUTRES: Record<string, typeof CAPTURE> = {
  "tenant-referral": { largeur: 1028, hauteur: 223 },
};

/**
 * Partie de la capture montrée sur téléphone, où l'écran entier serait illisible :
 * [gauche, haut, largeur, hauteur], en pixels de la capture. L'écran entier reste à un geste.
 */
export const CADRAGES: Record<string, [number, number, number, number]> = {
  "public-signup": [0, 165, 684, 525],
  "tenant-dashboard": [300, 85, 790, 305],
  "tenant-annees": [330, 385, 650, 390],
  "tenant-annees-create": [415, 85, 536, 690],
  "tenant-stores": [322, 385, 345, 345],
  "tenant-stores-create": [415, 168, 536, 525],
  "tenant-stores-products": [415, 155, 536, 555],
  "tenant-stores-capital": [415, 183, 536, 497],
  "tenant-stores-detail": [415, 140, 536, 585],
  "tenant-products": [325, 410, 670, 275],
  "tenant-products-create": [415, 230, 536, 400],
  "tenant-agents": [322, 380, 345, 295],
  "tenant-agents-create": [415, 265, 536, 330],
  "saler-ventes": [305, 335, 365, 325],
  "saler-ventes-create": [288, 250, 792, 360],
  "saler-depenses": [300, 95, 625, 300],
  "saler-depenses-create": [415, 102, 536, 660],
  "tenant-notifications": [700, 0, 480, 345],
  "tenant-stocks": [315, 350, 610, 420],
  "saler-stocks": [300, 90, 600, 270],
  "saler-stocks-create": [415, 235, 536, 390],
  "tenant-clients": [305, 95, 540, 240],
  "tenant-clients-promo": [415, 120, 536, 620],
  "tenant-liquidites": [320, 355, 690, 400],
  "tenant-creances": [720, 265, 640, 270],
  "tenant-dettes": [750, 265, 610, 310],
  "tenant-fonds": [320, 355, 650, 345],
  "tenant-immobilisations": [320, 355, 620, 400],
  "tenant-immobilisations-create": [415, 168, 536, 525],
  "tenant-journal": [320, 250, 670, 400],
  "tenant-cloture": [305, 190, 700, 285],
  "tenant-referral": [15, 15, 680, 125],
};
