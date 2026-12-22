"use server";

import { checkAdvisorAccess, type AdvisorAccess } from "@/lib/advisor/access";
import { CONTEXT_TTL_MS, RECOMMENDATIONS_TTL_MS, SharedCache, dailyLimit, takeDailyCall } from "@/lib/advisor/cache";
import { buildAdvisorContext } from "@/lib/advisor/context";
import { debitCredits } from "@/lib/advisor/credits";
import { buildFormattedContext, type FormattedContext } from "@/lib/advisor/format";
import { RECOMMENDATIONS_LOCK_MS, REQUEST_LOCK_MS, RESULT_TTL_MS, parseRequestId, runOnce } from "@/lib/advisor/idempotency";
import { loadPlaybook } from "@/lib/advisor/playbooks";
import { NOT_CONFIGURED_MESSAGE, UNAVAILABLE_MESSAGE, advisorComplete, isAdvisorConfigured, type LlmResult } from "@/lib/advisor/llm";
import { revalidatePath } from "next/cache";
import {
  RECOMMENDATIONS_FORMAT_INSTRUCTION,
  RECOMMENDATIONS_SCHEMA,
  parseRecommendations,
  type Recommendation,
} from "@/lib/advisor/recommendations";
import { BASE_INSTRUCTION, MAX_HISTORY_MESSAGES, MAX_MESSAGE_CHARS, getAdvisorRole, type AdvisorRoleDef } from "@/lib/advisor/roles";
import type { ActionResponse } from "./annees.actions";

/*
 * Actions du Conseiller. Chaque action : (1) vérifie session patron + Premium côté serveur, (2) construit le
 * contexte côté serveur avec le tenant de la session, (3) appelle le modèle sans jamais lever d'exception,
 * (4) ne facture les crédits qu'après une réponse réussie. Le conseiller ne fait aucune écriture métier.
 * Idempotence (lib/advisor/idempotency.ts) : une même demande n'est exécutée et débitée qu'une fois.
 * Économie de crédit OpenRouter : contexte en cache 10 min, recommandations en cache 6 h, plafond d'appels par jour
 * (Redis partagé, repli mémoire : lib/advisor/cache.ts).
 */

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const COST = { recommendations: 5, chat: 2, dossier: 10 } as const;
const MAX_TOKENS = { recommendations: 1600, chat: 1000, dossier: 2000 } as const;
const FAIL = (message: string) => ({ success: false as const, message });

const contextCache = new SharedCache<FormattedContext>("context", CONTEXT_TTL_MS);
const recommendationsCache = new SharedCache<Recommendation[]>("reco", RECOMMENDATIONS_TTL_MS);

function failureMessage(r: Extract<LlmResult, { ok: false }>): string {
  return r.reason === "not_configured" ? NOT_CONFIGURED_MESSAGE : UNAVAILABLE_MESSAGE;
}

const INVALID_REQUEST_MESSAGE = "Demande invalide. Actualisez la page puis réessayez.";
const BUSY_MESSAGE = "Cette demande est déjà en cours de traitement. Patientez un instant puis réessayez.";
const GENERATING_MESSAGE = "Génération déjà en cours. Patientez un instant puis réessayez.";

type Access = Extract<AdvisorAccess, { ok: true }>;

/** Exécute une demande identifiée par le client, une seule fois par tenant de la session. */
async function once<T>(tenantId: string, key: string[], execute: () => Promise<ActionResponse<T>>): Promise<ActionResponse<T>> {
  const { result } = await runOnce<ActionResponse<T>>({
    tenantId,
    key,
    lockMs: REQUEST_LOCK_MS,
    resultTtlMs: RESULT_TTL_MS,
    execute,
    succeeded: (r) => r.success,
    busy: () => FAIL(BUSY_MESSAGE),
  });
  return result;
}

/** Rôle, clé, solde : tout est contrôlé avant de construire le contexte (qui coûte des requêtes). */
type Prepared =
  | { error: string; access?: undefined; role?: undefined }
  | { error?: undefined; access: Extract<AdvisorAccess, { ok: true }>; role: AdvisorRoleDef };

function prepare(access: Access, roleId: string, cost: number): Prepared {
  const role = getAdvisorRole(roleId);
  if (!role) return { error: "Rôle inconnu." };
  if (!isAdvisorConfigured()) return { error: NOT_CONFIGURED_MESSAGE };
  if (access.credits.remaining < cost) return { error: `Crédits insuffisants (${access.credits.remaining} restants, ${cost} requis).` };
  return { access, role };
}

async function contextFor(tenantId: string, role: NonNullable<ReturnType<typeof getAdvisorRole>>): Promise<FormattedContext> {
  const hit = await contextCache.get(tenantId, role.id);
  if (hit) return hit.value;
  const formatted = buildFormattedContext(await buildAdvisorContext(tenantId), role);
  await contextCache.set(tenantId, role.id, formatted);
  return formatted;
}

/** Consigne du rôle : consigne courte + playbook commun + playbook du rôle (procédures, glossaire, seuils, exemples). */
function systemFor(role: NonNullable<ReturnType<typeof getAdvisorRole>>, task: string): string {
  return `${BASE_INSTRUCTION}\n\nRÔLE : ${role.label}\n${role.instruction}\n\n${loadPlaybook(role.id)}\n\n${task}`;
}

/** Appel du modèle sous le plafond quotidien du tenant. */
async function callModel(tenantId: string, req: Parameters<typeof advisorComplete>[0]): Promise<LlmResult | "limit"> {
  if (!(await takeDailyCall(tenantId))) return "limit";
  return advisorComplete(req);
}

const LIMIT_MESSAGE = () => `Limite quotidienne atteinte (${dailyLimit()} demandes par jour). Le conseiller sera de nouveau disponible demain.`;

const SPENT_MESSAGE = "Crédits insuffisants : ils viennent d'être utilisés par une autre demande. Rien n'a été débité.";

/**
 * Débit après une réponse réussie. false : le solde ne suffit plus, la réponse n'est pas livrée.
 * Une erreur de base ne fait pas perdre la réponse déjà obtenue.
 */
async function charge(access: Extract<AdvisorAccess, { ok: true }>, cost: number): Promise<boolean> {
  try {
    if (!(await debitCredits(access.tenantId, access.anneeId, cost))) return false;
    revalidatePath("/advisor");
  } catch (error) {
    console.error("[ADVISOR] débit des crédits impossible", error);
  }
  return true;
}

type RecommendationsData = { recommendations: Recommendation[]; cached: boolean; generatedAt: string };

async function cachedRecommendations(tenantId: string, roleId: string): Promise<ActionResponse<RecommendationsData> | null> {
  const hit = await recommendationsCache.get(tenantId, roleId);
  return hit ? { success: true, message: "Recommandations en mémoire.", data: { recommendations: hit.value, cached: true, generatedAt: new Date(hit.at).toISOString() } } : null;
}

async function generateRecommendations(access: Access, roleId: string): Promise<ActionResponse<RecommendationsData>> {
  const p = prepare(access, roleId, COST.recommendations);
  if (p.error !== undefined) return FAIL(p.error);
  const context = await contextFor(p.access.tenantId, p.role);
  const system = systemFor(p.role, `TÂCHE : ${p.role.recommendationFocus}.\n${RECOMMENDATIONS_FORMAT_INSTRUCTION}`);
  const messages = [{ role: "user" as const, content: "Quelles sont mes recommandations prioritaires, d'après mes chiffres ?" }];

  let parsed: Recommendation[] | null = null;
  for (let attempt = 0; attempt < 2 && !parsed; attempt++) {
    // Un seul nouvel essai si le JSON est invalide ou si les chiffres cités n'existent pas dans le contexte.
    const r = await callModel(p.access.tenantId, { kind: "analysis", system, context: context.text, messages, maxTokens: MAX_TOKENS.recommendations, jsonSchema: RECOMMENDATIONS_SCHEMA });
    if (r === "limit") return FAIL(LIMIT_MESSAGE());
    if (!r.ok) return FAIL(failureMessage(r));
    parsed = parseRecommendations(r.text, context.texts)?.recommendations ?? null;
  }
  if (!parsed) return FAIL("Le conseiller n'a pas pu formuler de recommandations exploitables. Réessayez dans un instant.");
  if (!(await charge(p.access, COST.recommendations))) return FAIL(SPENT_MESSAGE);
  await recommendationsCache.set(p.access.tenantId, p.role.id, parsed);
  return { success: true, message: "Recommandations générées.", data: { recommendations: parsed, cached: false, generatedAt: new Date().toISOString() } };
}

export async function getRecommendations(
  roleId: string,
  refresh = false,
): Promise<ActionResponse<RecommendationsData>> {
  try {
    const access = await checkAdvisorAccess();
    if (!access.ok) return FAIL(access.message);
    const role = getAdvisorRole(roleId);
    if (!role) return FAIL("Rôle inconnu.");

    if (!refresh) {
      const hit = await cachedRecommendations(access.tenantId, role.id);
      if (hit) return hit;
    }

    const { result, shared } = await runOnce<ActionResponse<RecommendationsData>>({
      tenantId: access.tenantId,
      key: ["reco", role.id],
      lockMs: RECOMMENDATIONS_LOCK_MS,
      // Revérifié sous le verrou : une génération vient peut-être de se terminer.
      execute: async () => (!refresh && (await cachedRecommendations(access.tenantId, role.id))) || generateRecommendations(access, role.id),
      succeeded: (r) => r.success,
      busy: () => FAIL(GENERATING_MESSAGE),
    });
    // Résultat partagé : cette demande n'a rien débité, l'écran ne doit pas décompter de crédits.
    return shared && result.success ? { ...result, data: { ...result.data, cached: true } } : result;
  } catch {
    return FAIL(UNAVAILABLE_MESSAGE);
  }
}

export async function sendChatMessage(
  roleId: string,
  message: string,
  history: ChatMessage[],
  requestId: string,
): Promise<ActionResponse<{ reply: string }>> {
  try {
    const text = typeof message === "string" ? message.trim() : "";
    if (!text) return FAIL("Message vide.");
    if (text.length > MAX_MESSAGE_CHARS) return FAIL(`Message trop long (${MAX_MESSAGE_CHARS} caractères maximum).`);
    const access = await checkAdvisorAccess();
    if (!access.ok) return FAIL(access.message);
    const role = getAdvisorRole(roleId);
    if (!role) return FAIL("Rôle inconnu.");
    const id = parseRequestId(requestId);
    if (!id) return FAIL(INVALID_REQUEST_MESSAGE);

    return await once<{ reply: string }>(access.tenantId, ["chat", role.id, id], async () => {
      const p = prepare(access, roleId, COST.chat);
      if (p.error !== undefined) return FAIL(p.error);
      const context = await contextFor(p.access.tenantId, p.role);

      // Historique venu du client : rôles et tailles revalidés, il n'a aucune autorité (pas de rôle « system »).
      const past = (Array.isArray(history) ? history : [])
        .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
        .slice(-MAX_HISTORY_MESSAGES)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }));
      while (past.length && past[0].role !== "user") past.shift();
      const messages: Array<{ role: "user" | "assistant"; content: string }> = [];
      for (const m of [...past, { role: "user" as const, content: text }]) {
        const prev = messages[messages.length - 1];
        if (prev && prev.role === m.role) prev.content += `\n${m.content}`;
        else messages.push({ ...m });
      }

      const system = systemFor(p.role, "TÂCHE : réponds à la question du tenant en 200 mots maximum. Pour chaque recommandation numérotée, cite le chiffre du contexte (valeur telle qu'écrite) qui la justifie, l'action concrète et l'impact attendu. N'écris pas la liste JSON : réponds en texte.");
      const r = await callModel(p.access.tenantId, { kind: "chat", system, context: context.text, messages, maxTokens: MAX_TOKENS.chat });
      if (r === "limit") return FAIL(LIMIT_MESSAGE());
      if (!r.ok) return FAIL(failureMessage(r));
      if (!(await charge(p.access, COST.chat))) return FAIL(SPENT_MESSAGE);
      return { success: true, message: "Réponse générée.", data: { reply: r.text } };
    });
  } catch {
    return FAIL(UNAVAILABLE_MESSAGE);
  }
}

/** Argumentaire du dossier de financement (rôle Financier), à partir du moteur de crédit. Aucun score inventé. */
export async function generateEnrichedDossier(requestId: string): Promise<ActionResponse<{ dossier: string; disclaimer: string }>> {
  try {
    const access = await checkAdvisorAccess();
    if (!access.ok) return FAIL(access.message);
    const id = parseRequestId(requestId);
    if (!id) return FAIL(INVALID_REQUEST_MESSAGE);

    return await once<{ dossier: string; disclaimer: string }>(access.tenantId, ["dossier", id], async () => {
      const p = prepare(access, "financier", COST.dossier);
      if (p.error !== undefined) return FAIL(p.error);
      const context = await contextFor(p.access.tenantId, p.role);
      const system = systemFor(p.role, `TÂCHE : rédige un brouillon d'argumentaire de dossier de financement, que le tenant relira avant de le transmettre. Structure : 1) Présentation de l'activité ; 2) Chiffres clés (par devise) ; 3) Capacité de remboursement et montant raisonnable à demander, tels que calculés par le moteur ; 4) Garanties à proposer ; 5) Points à renforcer avant dépôt. N'invente aucun score et aucune donnée absente du contexte. Maximum 400 mots. Réponds en texte, pas en JSON.`);
      const r = await callModel(p.access.tenantId, {
        kind: "dossier", system, context: context.text, maxTokens: MAX_TOKENS.dossier,
        messages: [{ role: "user", content: "Prépare le brouillon de mon dossier de financement." }],
      });
      if (r === "limit") return FAIL(LIMIT_MESSAGE());
      if (!r.ok) return FAIL(failureMessage(r));
      if (!(await charge(p.access, COST.dossier))) return FAIL(SPENT_MESSAGE);
      return {
        success: true,
        message: "Dossier généré.",
        data: {
          dossier: r.text,
          disclaimer: "Brouillon généré à titre indicatif. Il ne constitue pas une décision de crédit : la décision appartient à l'institution financière.",
        },
      };
    });
  } catch {
    return FAIL(UNAVAILABLE_MESSAGE);
  }
}
