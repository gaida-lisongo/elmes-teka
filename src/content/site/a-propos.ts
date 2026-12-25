/*
 * Textes de la page Qui sommes-nous.
 * Histoire : ../strategies/pitch/histoire-fondateur-voyage-heros.md et questions-fondateur.md, faits publics seulement.
 */
export const A_PROPOS = {
  titre: "Né au marché, à Kinshasa",
  coupe: "à Kinshasa",
  texte: "ELMES-TEKA est un outil de gestion conçu en République démocratique du Congo, par l'entreprise ELMES.",
  liens: [
    { libelle: "Lire l'histoire", href: "#histoire" },
    { libelle: "Découvrir ELMES", href: "#elmes" },
  ],
  histoire: {
    titre: "L'histoire du fondateur",
    coupe: "du fondateur",
    chapitres: [
      {
        titre: "Le confinement",
        texte: "Pendant la Covid, Gaïda Lisongo Baïta termine ses études. L'économie s'arrête. Il faut trouver de quoi manger.",
      },
      {
        titre: "La farine",
        texte: "Il réunit un premier capital de 80 dollars et vend de la farine sur l'avenue. Sa tante lui apprend à doser et à emballer.",
      },
      {
        titre: "Le marché de Gambela",
        texte: "Il rejoint ensuite sa mère au marché de Gambela et vend de la friperie. Il apprend à acheter, négocier et faire tourner le stock.",
      },
      {
        titre: "Tout dans la tête",
        texte: "Autour de lui, les mamans vendent depuis des années. Il n'en voit aucune tenir un cahier : tout reste dans la mémoire.",
      },
      {
        titre: "Apprendre les comptes",
        texte: "Il lit un livre de comptabilité et apprend à dresser un bilan, à côté des ballots.",
      },
      {
        titre: "ELMES-TEKA",
        texte: "Aujourd'hui ingénieur en informatique appliquée, il développe l'outil qui manquait à ces commerçantes.",
      },
    ],
  },
  convictions: {
    titre: "Ce que nous tenons",
    coupe: "nous tenons",
    liste: [
      // starter.md : mots du commerçant, Dollars et francs, Annulation et dépenses avec accord.
      { titre: "Des mots simples", texte: "Pas besoin d'être comptable pour noter une vente." },
      { titre: "Vos deux monnaies", texte: "Les dollars et les francs restent chacun à leur place." },
      { titre: "Le patron décide", texte: "Une annulation ou une dépense attend votre accord." },
      // business.md : Partage avec un partenaire, avec consentement.
      { titre: "Vos chiffres, votre accord", texte: "Une institution partenaire voit votre dossier seulement si vous le partagez." },
    ],
  },
  entreprise: {
    titre: "Qui est ELMES ?",
    coupe: "ELMES ?",
    // Les lettres du sigle, en couleur dans le nom complet.
    nom: [["EL", "ectro"], ["ME", "catronique"], ["S", "ervices"]],
    produit: "ELMES-TEKA est un produit d'ELectro MEcatronique Services.",
    texte: "ELectro MEcatronique Services est une société congolaise basée à Kinshasa. Elle travaille dans l'électrotechnique, les télécommunications, l'informatique et l'ingénierie appliquée.",
    direction: "LISONGO BAÏTA Gaïda, Directeur Technico-Commercial",
    // Coordonnées déjà publiées sur l'ancienne page.
    siege: "Kinshasa, République démocratique du Congo",
    telephone: { libelle: "+243 85 310 24 26", href: "tel:+243853102426" },
    email: { libelle: "electromecatronique01@gmail.com", href: "mailto:electromecatronique01@gmail.com" },
  },
  appel: { libelle: "Nous contacter", href: "/contact" },
  packs: { libelle: "Comparer les packs", href: "/packs#comparer" },
  compte: { libelle: "Créer mon compte", href: "/signup" },
};
