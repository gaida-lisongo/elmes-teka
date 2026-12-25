import type { GuideTopic } from "@/content/guide";

/** Pas de retour à la ligne avant une ponctuation double, ni à l'intérieur des guillemets. */
export const insecables = (texte: string) => texte.replace(/ ([:;?!»%])/g, "\u00a0$1").replace(/« /g, "«\u00a0");

/** Une phrase par ligne : le texte ne change pas, il se lit plus facilement sur un téléphone. */
export const phrases = (texte: string) => insecables(texte).split(/(?<=[.!?]) (?=[«A-ZÀÂÉÈÊÎÔ])/);

export type Lecteur = "Gestionnaire" | "Vendeur";

/** À qui s'adresse une fiche. « Gestionnaire et vendeur » compte pour les deux. */
export const lecteurs = (role: GuideTopic["role"]): Lecteur[] =>
  role === "Gestionnaire et vendeur" ? ["Gestionnaire", "Vendeur"] : [role];
