import type { PublicEventRow } from "@/lib/events/data";

/** La couverture choisie dans l'administration, sinon une photo du site. */
export function photoEvenement(e: Pick<PublicEventRow, "coverUrl" | "title" | "format">) {
  if (e.coverUrl) return { src: e.coverUrl, alt: `Illustration : ${e.title}` };
  return e.format === "WEBINAIRE"
    ? { src: "/images/smart/webinaire.webp", alt: "Le soir, une commerçante suit un webinaire sur son téléphone et prend des notes." }
    : { src: "/images/smart/comptoir.webp", alt: "Un téléphone et un cahier sur le comptoir d'une boutique." };
}
