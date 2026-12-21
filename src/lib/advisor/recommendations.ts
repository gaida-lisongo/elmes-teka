/* Recommandations prioritaires : schéma JSON, validation et consigne de format. Module pur. */

export const PRIORITIES = ["haute", "moyenne", "basse"] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface Recommendation {
  titre: string;
  /** Identifiants des chiffres du contexte qui justifient la recommandation (vérifiés côté serveur). */
  faits: string[];
  /** Texte de ces chiffres, rempli par le serveur à partir du contexte (jamais par le modèle). */
  chiffres: string[];
  action: string;
  impact: string;
  priorite: Priority;
}

/** Schéma envoyé au modèle (sorties structurées) : objet racine, additionalProperties false. */
export const RECOMMENDATIONS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["recommandations"],
  properties: {
    recommandations: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["titre", "faits", "action", "impact", "priorite"],
        properties: {
          titre: { type: "string" },
          faits: { type: "array", items: { type: "string" } },
          action: { type: "string" },
          impact: { type: "string" },
          priorite: { type: "string", enum: [...PRIORITIES] },
        },
      },
    },
  },
} as const;

export const RECOMMENDATIONS_FORMAT_INSTRUCTION = `Donne entre 3 et 5 recommandations prioritaires, de la plus importante à la moins importante.
Réponds UNIQUEMENT avec un objet JSON de la forme {"recommandations":[{"titre":"…","faits":["identifiant", …],"action":"…","impact":"…","priorite":"haute|moyenne|basse"}]}, sans texte autour ni balise de code.
- titre : une phrase courte, sans chiffre.
- faits : 1 à 3 identifiants EXACTS pris entre crochets dans le CONTEXTE (ex. ventes_2026-12_usd). Un identifiant absent du contexte fait rejeter la recommandation. Tu ne calcules aucun chiffre : le serveur affiche lui-même les chiffres cités.
- action : l'action concrète à faire cette semaine (qui, quoi, pour quand), sans inventer de montant ni de pourcentage.
- impact : l'effet attendu en mots, sans chiffre inventé et sans promesse.
- priorite : haute, moyenne ou basse.`;

const clip = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

export interface ParseResult { recommendations: Recommendation[]; rejected: number }

/**
 * Extrait et valide la réponse du modèle. Une recommandation sans identifiant, ou qui cite un identifiant absent
 * du contexte, est REJETÉE. Retourne null si la réponse n'est pas du JSON valide ou si rien n'est retenu.
 */
export function parseRecommendations(raw: string, texts: Record<string, string>): ParseResult | null {
  if (typeof raw !== "string") return null;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let data: unknown;
  try { data = JSON.parse(raw.slice(start, end + 1)); } catch { return null; }
  const list = (data as { recommandations?: unknown })?.recommandations;
  if (!Array.isArray(list)) return null;
  const out: Recommendation[] = [];
  let rejected = 0;
  for (const item of list) {
    if (!item || typeof item !== "object") { rejected++; continue; }
    const r = item as Record<string, unknown>;
    const titre = clip(r.titre, 140);
    const action = clip(r.action, 500);
    const faits = Array.isArray(r.faits) ? r.faits.filter((f): f is string => typeof f === "string").map((f) => f.trim().replace(/^\[|\]$/g, "")) : [];
    const known = faits.length > 0 && faits.every((f) => Object.hasOwn(texts, f));
    if (!titre || !action || !known) { rejected++; continue; }
    const priorite = (PRIORITIES as readonly string[]).includes(r.priorite as string) ? (r.priorite as Priority) : "moyenne";
    out.push({ titre, faits: faits.slice(0, 3), chiffres: faits.slice(0, 3).map((f) => texts[f]), action, impact: clip(r.impact, 300), priorite });
  }
  return out.length >= 1 ? { recommendations: out.slice(0, 5), rejected } : null;
}
