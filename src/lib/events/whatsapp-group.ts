/* Lien d'invitation d'un groupe WhatsApp, sans dépendance (serveur, client et tests). */

/** Lien ramené à https://chat.whatsapp.com/CODE (paramètres de suivi retirés) ; null s'il n'est pas un lien de groupe. */
export function normalizeWhatsappGroupUrl(value: string | null | undefined): string | null {
  const match = /^https:\/\/chat\.whatsapp\.com\/(?:invite\/)?([A-Za-z0-9_-]{10,64})\/?(?:[?#]\S*)?$/.exec((value ?? "").trim());
  return match ? `https://chat.whatsapp.com/${match[1]}` : null;
}
