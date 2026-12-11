import { randomInt } from "node:crypto";
import QRCode from "qrcode";

/* Codes d'invitation personnels et QR code (côté serveur uniquement). */

// Sans caractères ambigus (0/O, 1/I/L) : le code reste lisible et dictable au téléphone.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generateInviteCode(): string {
  const pick = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `TK-${pick()}-${pick()}`;
}

export function normalizeInviteCode(value: string): string | null {
  const code = (value ?? "").trim().toUpperCase();
  return /^TK-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code) ? code : null;
}

export function invitationPath(code: string): string {
  return `/evenements/invitation/${code}`;
}

/** QR code SVG (texte) pointant vers la page d'invitation. */
export async function invitationQrSvg(url: string): Promise<string> {
  return QRCode.toString(url, { type: "svg", errorCorrectionLevel: "M", margin: 1, color: { dark: "#102B50", light: "#FFFFFF" } });
}
