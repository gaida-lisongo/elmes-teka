---
name: elmes-advisor
description: "Conseiller IA d'ELMES-TEKA (/advisor, rôles Marketing, Financier, Commercial). À charger AVANT d'ajouter un rôle, de modifier un playbook, le contexte chiffré, le format des recommandations, le contrôle d'accès Premium, le fournisseur OpenRouter ou le coût en crédit du Conseiller. Contient la règle « le modèle ne calcule jamais », la structure des fichiers, la confidentialité et les tests à lancer."
---

# ELMES-TEKA — Conseiller IA

Lis d'abord `AGENTS.md`, `CONTEXT.md`, `src/lib/business/rules.ts` (seule règle de calcul) et `.claude/skills/elmes-ui/SKILL.md` pour l'écran.

## Carte des fichiers
| Fichier | Rôle |
|---|---|
| `src/lib/advisor/roles.ts` | **Tableau `ADVISOR_ROLES`** : id, libellé, consigne, sections de contexte utiles, suggestions. Pur. |
| `src/lib/advisor/playbooks/{commun,marketing,financier,commercial}.md` | Skills métier : procédures, glossaire, seuils, exemples. Chargés par `playbooks.ts`. |
| `src/lib/advisor/playbooks.ts` | Charge et rend les playbooks. Les seuils `{{variable}}` viennent de `src/lib/credit/params.ts`. |
| `src/lib/advisor/context.ts` | Constructeur serveur du contexte (agrégations MongoDB, `tenantId` de la session). |
| `src/lib/advisor/format.ts` | Met le contexte en texte, un chiffre par ligne avec identifiant. Pur, testé. |
| `src/lib/advisor/recommendations.ts` | Schéma JSON et validation des recommandations. Pur, testé. |
| `src/lib/advisor/llm.ts` | Appel OpenRouter, jamais d'exception. |
| `src/lib/advisor/cache.ts` | Caches et plafond d'appels par jour : Redis Upstash partagé, repli mémoire. |
| `src/lib/advisor/idempotency.ts` | Une même demande exécutée et débitée une seule fois (verrou, résultat mémorisé). |
| `src/lib/advisor/credits.ts` | Débit atomique des crédits (jamais dans un fichier « use server »). |
| `src/lib/advisor/access.ts` | Contrôle serveur : session patron, abonnement, Premium. |
| `src/lib/advisor/promotions-bridge.ts` | Pont typé vers le moteur de promotions RFM (`lib/promotions`). |
| `src/actions/advisor.actions.ts` | Actions : `getRecommendations`, `sendChatMessage`, `generateEnrichedDossier`. |
| `src/app/(admin)/advisor/` | Page (serveur) et `AdvisorClient.tsx`. |

## Règle d'or : le modèle ne calcule JAMAIS un chiffre
Tout montant, pourcentage, rang et écart est calculé côté serveur (`format.ts`, `context.ts`) et porte un identifiant (`ventes_variation_usd`, `boutique_1_usd`, `fin_montant`…). Le modèle cite ces identifiants dans `faits`. `parseRecommendations` **rejette** une recommandation sans identifiant ou avec un identifiant absent du contexte, puis le serveur affiche lui-même le texte du chiffre. Pour un nouveau chiffre : calcule-le dans le contexte, donne-lui un identifiant, ne demande jamais au modèle de le déduire. Un total par devise, jamais USD + CDF (sauf le dossier de crédit, converti dans sa propre devise).

## Ajouter un rôle
1. Ajoute une entrée dans `ADVISOR_ROLES` (`roles.ts`) : `id` en minuscules sans accent, `sections` utiles, `suggestions`.
2. Crée `playbooks/<id>.md` : mission et limites, procédures pas à pas, seuils (avec `{{variables}}` ajoutées dans `playbookVariables`), glossaire si nouveau, 1 ou 2 exemples complets (contexte puis JSON).
3. Si le rôle a besoin d'une nouvelle section de données : ajoute l'id dans `AdvisorSectionId` et `ALL_SECTIONS`, la donnée dans `AdvisorSections`, la lecture dans `context.ts` (avec `run(...)`), le rendu dans `sectionBlock` de `format.ts`.
4. Le sélecteur de l'écran (`Segmented`) et la page se mettent à jour seuls. Lance les tests.

## Modifier un playbook
Ne recopie jamais un seuil : utilise `{{variable}}` (`playbookVariables`). Garde les exemples valides (identifiants réels). Un playbook court vaut mieux qu'un long : il part à chaque appel. Il n'y a pas de RAG vectoriel : les données sont structurées, on passe par des agrégats calculés.

## Contrôle d'accès
`checkAdvisorAccess()` dans CHAQUE action et dans la page : session patron (`getTenantSession`), abonnement payé en cours, plan avec la fonction `ai` (`hasPlanFeature`, donc Premium). Les autres plans voient l'invitation Premium, sans aucun appel au modèle. Le rôle et l'historique venus du client sont revalidés côté serveur.

## Économie de crédit OpenRouter
Modèles payants peu coûteux (`z-ai/glm-5.3-flash`, repli `deepseek/deepseek-v4-flash`), jamais `:free` ni `openrouter/free`. Réglables par `AI_MODEL_CHAT`, `AI_MODEL_ANALYSIS`, `AI_MODEL_DOSSIER`, `AI_MODEL_FALLBACK`, `AI_MODEL`. `temperature` 0,2, `max_tokens` bornés, raisonnement `low`. Contexte en cache 10 min, recommandations en cache 6 h par tenant et rôle (bouton « Actualiser »), historique de chat à 8 messages, plafond `AI_DAILY_LIMIT` (40) appels par tenant et par jour. Les crédits Annee ne sont débités qu'après une réponse réussie, jamais pour une réponse en cache ; le débit est conditionnel (`debitCredits`) et, si le solde ne suffit plus, la réponse n'est pas livrée.

Caches et compteur passent par le Redis de `lib/cache/redis.ts` (`persistentTenantKey` : `persist:tenant:{id}:advisor:…`), pas par `tenantCacheKey` seul, que le temps réel purge à chaque changement de données. Redis absent, lent (1,5 s) ou en erreur : repli sur la mémoire de l'instance, sans exception.

## Idempotence
`runOnce` (`idempotency.ts`) entoure tout appel payant ; toute nouvelle action payante doit y passer. Clé toujours liée au tenant de la session.
- Chat et dossier : le client envoie un UUID v4 (`crypto.randomUUID()`), créé une fois par envoi et réutilisé si l'envoi est rejoué ; `parseRequestId` rejette tout autre format. Résultat réussi mémorisé 1 h et rendu tel quel, avant les contrôles de solde et de plafond. Verrou 150 s.
- Recommandations : une génération à la fois par tenant et par rôle (verrou 240 s), sans résultat mémorisé hors du cache de 6 h. Une demande simultanée reçoit le même résultat (`cached: true`) ou « Génération déjà en cours ».
- Verrou Redis `SET NX` entre instances, promesse en cours dans l'instance. Redis absent, lent ou en erreur : mémoire seule. Un échec n'est pas mémorisé. Si le délai des appels au modèle change (`llm.ts`), ajuste les verrous.

## Confidentialité
Le contexte est construit côté serveur avec le `tenantId` de la session. Pas de numéro de téléphone ni d'e-mail de client (clients = prénom + initiale, `clientLabel`), pas de secret, pas d'identifiant interne. Les libellés libres passent par `scrubPII`. Le conseiller n'écrit rien en base.

## Tests
- `node --test --test-isolation=none tests/advisor/*.test.mjs` (playbooks, rejet d'un identifiant inconnu, contexte sans téléphone ni e-mail ; `parcours.test.mjs` : actions de bout en bout sans clé ni réseau, cache Redis et repli, débit).
- `node node_modules/typescript/bin/tsc --noEmit -p .` et `node node_modules/eslint/bin/eslint.js src/lib/advisor src/actions/advisor.actions.ts "src/app/(admin)/advisor"`.
- `pnpm test`. Vérification à l'écran : voir la règle n°1 de `elmes-ui`.
