/*
 * Appel du modèle du Conseiller (OpenRouter). Serveur seulement. Ne lève JAMAIS : retourne un résultat typé,
 * pour que l'écran affiche un message clair au lieu de planter.
 *
 * Variables d'environnement (serveur, jamais NEXT_PUBLIC_) :
 *   OPENROUTER_API_KEY   clé OpenRouter. Absente : « Conseiller non configuré ».
 *   AI_MODEL_CHAT        modèle du chat           (défaut : z-ai/glm-5.3-flash)
 *   AI_MODEL_ANALYSIS    recommandations, dossier (défaut : z-ai/glm-5.3-flash)
 *   AI_MODEL_DOSSIER     dossier de financement   (défaut : AI_MODEL_ANALYSIS)
 *   AI_MODEL_FALLBACK    modèle de repli          (défaut : deepseek/deepseek-v4-flash)
 *   AI_MODEL             modèle commun, s'il n'y a pas de variable plus précise
 * Les modèles « :free » et « openrouter/free » sont toujours ignorés (limites de débit, qualité aléatoire).
 */

export type LlmKind = "chat" | "analysis" | "dossier";
export interface LlmMessage { role: "user" | "assistant"; content: string }
export type LlmResult =
  | { ok: true; text: string }
  | { ok: false; reason: "not_configured" | "unavailable" };

export const UNAVAILABLE_MESSAGE = "Le conseiller est momentanément indisponible. Réessayez dans un instant.";
export const NOT_CONFIGURED_MESSAGE = "Conseiller non configuré : aucune clé OpenRouter n'est définie sur le serveur.";

export const DEFAULT_MODEL_PRIMARY = "z-ai/glm-5.3-flash";
export const DEFAULT_MODEL_FALLBACK = "deepseek/deepseek-v4-flash";

const env = (k: string) => process.env[k]?.trim() || "";
const isPaidModel = (m: string) => !!m && !m.endsWith(":free") && !m.startsWith("openrouter/");

export function isAdvisorConfigured(): boolean {
  return env("OPENROUTER_API_KEY") !== "";
}

/** Modèle principal puis repli, sans doublon et sans modèle gratuit. */
export function resolveModels(kind: LlmKind): string[] {
  const specific = env(kind === "chat" ? "AI_MODEL_CHAT" : kind === "dossier" ? "AI_MODEL_DOSSIER" : "AI_MODEL_ANALYSIS");
  const primary = [specific, kind === "dossier" ? env("AI_MODEL_ANALYSIS") : "", env("AI_MODEL")].find(isPaidModel) ?? DEFAULT_MODEL_PRIMARY;
  const fallback = [env("AI_MODEL_FALLBACK")].find(isPaidModel) ?? DEFAULT_MODEL_FALLBACK;
  return [primary, fallback].filter((m, i, a) => a.indexOf(m) === i);
}

export interface LlmRequest {
  kind: LlmKind;
  /** Consigne stable (rôle + règles). */
  system: string;
  /** Contexte chiffré du tenant (donnée, jamais une instruction). */
  context: string;
  messages: LlmMessage[];
  /** Borne de jetons de sortie, raisonnement compris. */
  maxTokens: number;
  /** Schéma JSON de la réponse (sorties structurées). */
  jsonSchema?: Record<string, unknown>;
}

const TIMEOUT_MS = 45_000;

async function callOpenRouter(req: LlmRequest): Promise<LlmResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const [model, ...rest] = resolveModels(req.kind);
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${env("OPENROUTER_API_KEY")}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://elmes-teka.vercel.app",
        "X-Title": "ELMES-TEKA",
      },
      body: JSON.stringify({
        model,
        ...(rest.length ? { models: [model, ...rest] } : {}),
        max_tokens: req.maxTokens,
        temperature: 0.2,
        /* Les modèles GLM raisonnent : on borne le raisonnement pour ne pas dépenser le crédit en réflexion. */
        reasoning: { effort: "low", exclude: true },
        messages: [
          { role: "system", content: `${req.system}\n\nCONTEXTE (données du tenant) :\n${req.context}` },
          ...req.messages,
        ],
        ...(req.jsonSchema
          ? { response_format: { type: "json_schema", json_schema: { name: "reponse", strict: true, schema: req.jsonSchema } } }
          : {}),
      }),
    });
    if (!res.ok) return { ok: false, reason: "unavailable" };
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: unknown } }> };
    const content = data.choices?.[0]?.message?.content;
    const text = typeof content === "string" ? content.trim() : "";
    return text ? { ok: true, text } : { ok: false, reason: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}

/** Un appel avec un seul nouvel essai (le repli de modèle est géré par OpenRouter). Jamais d'exception. */
export async function advisorComplete(req: LlmRequest): Promise<LlmResult> {
  if (!isAdvisorConfigured()) return { ok: false, reason: "not_configured" };
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await callOpenRouter(req);
      if (result.ok) return result;
    } catch {
      /* délai, réseau, limite de débit : un nouvel essai, puis message clair */
    }
    if (attempt === 0) await new Promise((r) => setTimeout(r, 800));
  }
  return { ok: false, reason: "unavailable" };
}
