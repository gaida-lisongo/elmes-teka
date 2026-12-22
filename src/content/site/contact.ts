/*
 * Textes de la page Contact. Coordonnées reprises de la page actuelle (contact/page.tsx).
 * Le numéro WhatsApp vient de elmesWhatsapp() (lib/events/constants.ts) : masquer le bouton s'il est vide.
 */
export const CONTACT = {
  titre: "Parlons de votre commerce",
  texte: "Écrivez-nous sur WhatsApp ou appelez-nous. Vous pouvez aussi envoyer un message.",
  whatsapp: { libelle: "Écrire sur WhatsApp", message: "Bonjour, je voudrais en savoir plus sur ELMES-TEKA." },
  telephone: { libelle: "Appeler", affiche: "+243 85 310 24 26", href: "tel:+243853102426" },
  email: { libelle: "E-mail", affiche: "contact@elmes-solution.site", href: "mailto:contact@elmes-solution.site" },
  adresse: { libelle: "Adresse", lignes: ["98 Busudjanoa, ONL/Kasa-Vubu", "Kinshasa, RDC"] },
  horaires: {
    titre: "Quand nous joindre (heure de Kinshasa)",
    liste: [
      { jours: "Lundi au vendredi", heures: "08h00 à 17h00" },
      { jours: "Samedi", heures: "09h00 à 13h00" },
      { jours: "Dimanche et jours fériés", heures: "Fermé" },
    ],
  },
  delai: "Nous répondons généralement en 24 heures ouvrées.",
  formulaire: {
    titre: "Envoyer un message",
    champs: {
      nom: "Votre nom",
      email: "Votre e-mail",
      telephone: "Votre téléphone (facultatif)",
      sujet: "Sujet",
      message: "Votre message",
    },
    // Valeurs attendues par contact/actions.ts.
    sujets: [
      { valeur: "demarrer", libelle: "Commencer avec ELMES-TEKA" },
      { valeur: "facturation", libelle: "Question sur un paiement" },
      { valeur: "support", libelle: "Besoin d'aide" },
      { valeur: "partenariat", libelle: "Partenariat" },
      { valeur: "autre", libelle: "Autre" },
    ],
    bouton: "Envoyer",
    succes: "Message envoyé. Merci, nous vous répondrons.",
  },
};
