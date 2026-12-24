/*
 * Textes des pages Webinaires (/evenements et /evenements/[slug]).
 * Titre, date, heure, durée, programme et statut viennent de la base : ne pas les écrire ici.
 * Le parcours d'inscription suit actions/events.actions.ts et InvitationRequestForm.
 */
import type { EventFormat } from "@/lib/events/enums";

export const WEBINAIRES = {
  titre: "Une heure pour voir clair",
  coupe: "pour",
  texte: "Des webinaires pour les commerçants : en ligne, depuis votre téléphone, sans vous déplacer.",
  prochain: { WEBINAIRE: "Prochain webinaire", PRESENTIEL: "Prochain rendez-vous" } satisfies Record<EventFormat, string>,
  bouton: "Demander mon invitation",
  aucun: "Aucun webinaire programmé pour le moment. Revenez bientôt.",
  dates: { titre: "Les autres dates", coupe: "dates" },
  passes: { titre: "Les sessions passées", coupe: "passées" },
};

type Etapes = { titre: string; coupe: string; points: { titre: string; texte: string }[] };

/** Ce qui se passe vraiment après la demande, selon le format. */
export const ETAPES: Record<EventFormat, Etapes> = {
  WEBINAIRE: {
    titre: "Comment participer au webinaire",
    coupe: "au",
    points: [
      { titre: "Demandez votre invitation", texte: "Remplissez le formulaire : votre nom, votre numéro WhatsApp, votre commune et votre activité." },
      { titre: "Continuez sur WhatsApp", texte: "Après l'envoi, un bouton ouvre le groupe du webinaire ou notre discussion. Notre équipe valide votre demande." },
      { titre: "Suivez le direct", texte: "Le lien de connexion arrive sur WhatsApp. Ouvrez-le quelques minutes avant l'heure." },
    ],
  },
  PRESENTIEL: {
    titre: "Comment participer à la rencontre",
    coupe: "à la",
    points: [
      { titre: "Demandez votre invitation", texte: "Votre nom, votre numéro WhatsApp, votre commune et votre activité, puis votre place dans la salle." },
      { titre: "Recevez-la sur WhatsApp", texte: "Si votre profil correspond, vous recevez l'adresse exacte et votre QR code personnel." },
      { titre: "Venez avec votre QR code", texte: "Il est scanné à l'entrée." },
    ],
  },
};

export const FICHE = {
  WEBINAIRE: {
    nom: "webinaire",
    lieu: "En ligne et gratuit",
    acces: "Lien de connexion envoyé sur WhatsApp",
    points: "Ce que vous allez apprendre",
    pointsCoupe: "allez",
  },
  PRESENTIEL: {
    nom: "événement",
    lieu: "En salle, entrée gratuite",
    acces: "Adresse envoyée aux invités",
    points: "Ce que vous allez vivre",
    pointsCoupe: "allez",
  },
} satisfies Record<EventFormat, Record<string, string>>;
