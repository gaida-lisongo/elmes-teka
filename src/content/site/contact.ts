/*
 * Textes de la page Contact. Coordonnées, horaires et délai repris de l'ancienne page.
 * Le numéro WhatsApp vient de elmesWhatsapp() (lib/events/constants.ts) : masquer le bouton s'il est vide.
 */
export const CONTACT = {
  titre: "Parlons de votre commerce",
  coupe: "votre",
  texte: "Écrivez-nous sur WhatsApp ou appelez-nous. Vous pouvez aussi envoyer un message.",
  whatsapp: { libelle: "Écrire sur WhatsApp", message: "Bonjour, je voudrais en savoir plus sur ELMES-TEKA." },
  telephone: { libelle: "Appeler", affiche: "+243 85 310 24 26", href: "tel:+243853102426" },
  email: { libelle: "E-mail", affiche: "electromecatronique01@gmail.com", href: "mailto:electromecatronique01@gmail.com" },
  adresse: { libelle: "Adresse", lignes: ["98 Busudjanoa, ONL/Kasa-Vubu", "Kinshasa, RDC"] },
  horaires: {
    titre: "Quand nous joindre",
    coupe: "nous",
    note: "Heures de Kinshasa.",
    // `plage` : les mêmes heures en chiffres, pour dessiner la barre.
    liste: [
      { jours: "Lundi au vendredi", heures: "08h00 à 17h00", plage: [8, 17] },
      { jours: "Samedi", heures: "09h00 à 13h00", plage: [9, 13] },
      { jours: "Dimanche et jours fériés", heures: "Fermé", plage: null },
    ] as { jours: string; heures: string; plage: [number, number] | null }[],
  },
  delai: "Nous répondons généralement dans les 24 heures ouvrées.",
  formulaire: {
    titre: "Envoyer un message",
    coupe: "message",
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
    choisir: "Choisissez un sujet",
    exemples: { nom: "Ex. Grâce Mbuyi", email: "vous@exemple.cd", telephone: "+243 XX XXX XXXX", message: "Décrivez votre question ou votre demande" },
    bouton: "Envoyer le message",
    envoi: "Envoi en cours…",
    succes: { titre: "Message envoyé", texte: "Merci. Nous vous répondrons dans les 24 heures ouvrées.", encore: "Envoyer un autre message" },
  },
  appel: {
    titre: "Prêt à essayer ELMES-TEKA ?",
    coupe: "ELMES-TEKA",
    bouton: { libelle: "Créer mon compte", href: "/signup" },
    packs: { libelle: "Comparer les packs", href: "/packs" },
  },
};
