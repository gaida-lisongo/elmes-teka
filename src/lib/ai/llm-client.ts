import { advisorComplete } from "@/lib/advisor/llm";

/**
 * Compatibilité : ancien point d'entrée. Le fournisseur (OpenRouter) et les modèles se règlent par variables
 * d'environnement (voir src/lib/advisor/llm.ts). Ce fichier n'est plus une Server Action (il était exposé au
 * client), n'a plus de modèle gratuit ni de repli `openrouter/free`.
 */
export async function callLLM(type: "chat" | "analysis" | "dossier", system: string, user: string): Promise<string> {
  const result = await advisorComplete({ kind: type, system, context: "—", messages: [{ role: "user", content: user }], maxTokens: 1200 });
  if (!result.ok) throw new Error(result.reason);
  return result.text;
}
