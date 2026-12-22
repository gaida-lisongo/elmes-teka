/*
 * Textes de la page Webinaires (route /evenements). En ligne seulement, 1 heure.
 * Parcours d'invitation : actions/events.actions.ts (format WEBINAIRE).
 * La date, l'heure et le statut viennent de la base. Régler chaque session sur 60 minutes dans l'administration.
 */
export const WEBINAIRES = {
  titre: "Une heure pour voir clair",
  texte: "Des webinaires pour les commerçants : en ligne, depuis votre téléphone, sans vous déplacer.",
  reperes: ["En ligne", "1 heure", "Gratuit"],
  prochain: { titre: "Prochain webinaire", bouton: "Demander mon invitation" },
  aucun: "Aucun webinaire programmé pour le moment. Revenez bientôt.",
  passes: "Sessions passées",
  deroule: {
    titre: "Pendant cette heure",
    // ../strategies/webinaire/README.md : parcours de démonstration.
    points: [
      { titre: "Une vente en direct", texte: "Le vendeur vend, le stock baisse." },
      { titre: "La place du patron", texte: "Une dépense à approuver, puis le tableau de bord." },
      { titre: "Vos clients", texte: "Les promotions proposées à partir des ventes." },
      { titre: "Vos questions", texte: "Posez-les et voyez quel pack vous convient." },
    ],
  },
  inscription: {
    titre: "Comment participer",
    // events.actions.ts : demande d'invitation, réponse WhatsApp, lien réservé aux invités.
    etapes: [
      { titre: "Demandez votre invitation", texte: "Remplissez le formulaire avec votre nom, votre numéro WhatsApp et votre activité." },
      { titre: "Attendez notre réponse", texte: "Elle arrive sur WhatsApp." },
      { titre: "Connectez-vous", texte: "Ouvrez le lien reçu, à l'heure prévue." },
    ],
  },
};
