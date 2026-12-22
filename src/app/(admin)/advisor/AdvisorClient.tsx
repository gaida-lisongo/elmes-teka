"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { sendChatMessage, getRecommendations, generateEnrichedDossier } from "@/actions/advisor.actions";
import { initiateRecharge, verifyRecharge } from "@/actions/credits.actions";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { RECHARGE_PACKS, type RechargePack } from "@/lib/payments/plans";
import { Empty, PageHeader, Panel, ProgressLine, Segmented, StatusPill, cx, pillButton, type Tone } from "@/components/console/ui";
import StatCard from "@/components/console/StatCard";
import { Drawer } from "@/components/ui/drawer";
import { BoltIcon, ChatIcon, DollarLineIcon, PaperPlaneIcon, ShootingStarIcon } from "@/icons";
import type { Recommendation } from "@/lib/advisor/recommendations";

type Message = { role: "user" | "assistant"; content: string };
type RoleOption = { id: string; label: string; description: string; suggestions: string[] };
type RecoState = { items: Recommendation[]; cached: boolean; at: string; loading: boolean; error: string | null };

const COST = { chat: 2, recommendations: 5, dossier: 10 } as const;
const PRIORITY_TONE: Record<Recommendation["priorite"], Tone> = { haute: "error", moyenne: "warning", basse: "info" };
const CRUMBS = [{ label: "Tableau de bord", href: "/dashboard" }, { label: "Bilan" }, { label: "Conseiller" }];
const EMPTY_RECO: RecoState = { items: [], cached: false, at: "", loading: false, error: null };
const NETWORK_MESSAGE = "La réponse n'est pas arrivée. Renvoyez la même demande : elle ne sera pas facturée deux fois.";

export default function AdvisorClient({
  anneeId,
  creditsTotal,
  creditsUsed,
  roles,
}: {
  anneeId: string;
  creditsTotal: number;
  creditsUsed: number;
  roles: RoleOption[];
}) {
  const [roleId, setRoleId] = useState(roles[0]?.id ?? "");
  const role = roles.find((r) => r.id === roleId) ?? roles[0];
  const [used, setUsed] = useState(creditsUsed);
  const balance = creditsTotal - used;

  /* Historique de la session, par rôle (jamais enregistré). */
  const [chats, setChats] = useState<Record<string, Message[]>>({});
  const [recos, setRecos] = useState<Record<string, RecoState>>({});
  const [input, setInput] = useState("");
  const [isPending, startTransition] = useTransition();
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [rechargeStatus, setRechargeStatus] = useState<string | null>(null);
  const [rechargeLoading, setRechargeLoading] = useState(false);
  const [phone, setPhone] = useState("");
  const router = useRouter();
  const [dossier, setDossier] = useState<{ loading: boolean; text: string | null; disclaimer: string; error: string | null }>({ loading: false, text: null, disclaimer: "", error: null });
  const bottomRef = useRef<HTMLDivElement>(null);
  /* Identifiant de chaque envoi non abouti, réutilisé si le même envoi est rejoué. */
  const requestIds = useRef(new Map<string, string>());

  function requestIdFor(key: string): string {
    const id = requestIds.current.get(key) ?? crypto.randomUUID();
    requestIds.current.set(key, id);
    return id;
  }

  const messages = chats[roleId] ?? [];
  const reco = recos[roleId] ?? EMPTY_RECO;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length, roleId]);

  function pushMessage(id: string, m: Message) {
    setChats((prev) => ({ ...prev, [id]: [...(prev[id] ?? []), m] }));
  }

  function send(text: string) {
    const question = text.trim();
    if (!question || isPending) return;
    if (balance < COST.chat) {
      setRechargeOpen(true);
      return;
    }
    const id = roleId;
    const history = messages.slice(-8).map((m) => ({ role: m.role, content: m.content }));
    setInput("");
    pushMessage(id, { role: "user", content: question });
    const key = `chat:${id}:${question}`;
    const requestId = requestIdFor(key);
    startTransition(async () => {
      try {
        const result = await sendChatMessage(id, question, history, requestId);
        if (result.success) {
          requestIds.current.delete(key);
          pushMessage(id, { role: "assistant", content: result.data.reply });
          setUsed((u) => u + COST.chat);
        } else {
          pushMessage(id, { role: "assistant", content: result.message });
        }
      } catch {
        setInput(question);
        pushMessage(id, { role: "assistant", content: NETWORK_MESSAGE });
      }
    });
  }

  async function loadRecommendations(refresh: boolean) {
    const id = roleId;
    if (refresh && balance < COST.recommendations) {
      setRechargeOpen(true);
      return;
    }
    setRecos((prev) => ({ ...prev, [id]: { ...(prev[id] ?? EMPTY_RECO), loading: true, error: null } }));
    const result = await getRecommendations(id, refresh).catch(() => ({ success: false as const, message: NETWORK_MESSAGE }));
    if (result.success) {
      setRecos((prev) => ({ ...prev, [id]: { items: result.data.recommendations, cached: result.data.cached, at: result.data.generatedAt, loading: false, error: null } }));
      if (!result.data.cached) setUsed((u) => u + COST.recommendations);
    } else {
      setRecos((prev) => ({ ...prev, [id]: { ...(prev[id] ?? EMPTY_RECO), loading: false, error: result.message } }));
    }
  }

  async function handleDossier() {
    if (balance < COST.dossier) {
      setRechargeOpen(true);
      return;
    }
    setDossier((d) => ({ ...d, loading: true, error: null }));
    const result = await generateEnrichedDossier(requestIdFor("dossier")).catch(() => ({ success: false as const, message: NETWORK_MESSAGE }));
    if (result.success) {
      requestIds.current.delete("dossier");
      setDossier({ loading: false, text: result.data.dossier, disclaimer: result.data.disclaimer, error: null });
      setUsed((u) => u + COST.dossier);
    } else {
      setDossier((d) => ({ ...d, loading: false, error: result.message }));
    }
  }

  async function handleRecharge(pack: RechargePack) {
    if (phone.trim().length < 8) {
      setRechargeStatus("Saisissez d'abord le numéro Mobile Money qui paie.");
      return;
    }
    setRechargeLoading(true);
    setRechargeStatus("Envoi de la demande à FlexPay…");
    const result = await initiateRecharge(anneeId, pack, phone);
    setRechargeLoading(false);
    setRechargeStatus(result.success ? `${result.message} Référence : ${result.data.orderNumber}` : result.message);
  }

  async function handleVerify() {
    setRechargeLoading(true);
    const result = await verifyRecharge(anneeId);
    setRechargeLoading(false);
    setRechargeStatus(result.message);
    if (result.success) router.refresh();
  }

  const usedPercent = creditsTotal > 0 ? (used / creditsTotal) * 100 : 0;
  const generatedLabel = reco.at ? new Date(reco.at).toLocaleString("fr-FR", { timeZone: "Africa/Kinshasa", dateStyle: "short", timeStyle: "short" }) : "";

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        crumbs={CRUMBS}
        title="Conseiller"
        subtitle="Marketing, finance et vente : des conseils chiffrés tirés de vos propres données."
        actions={
          <button type="button" onClick={() => setRechargeOpen(true)} className={pillButton.primary}>
            <span className={pillButton.primaryIcon}>
              <BoltIcon aria-hidden="true" />
            </span>
            Recharger mes crédits
          </button>
        }
      />

      <div className="flex flex-col gap-2">
        <Segmented value={roleId} options={roles.map((r) => ({ value: r.id, label: r.label }))} onChange={setRoleId} />
        {role && <p className="text-sm text-gray-500 dark:text-gray-400">{role.description}</p>}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard index={1} icon={<BoltIcon />} label="Crédits disponibles" value={balance.toLocaleString("fr-FR")} hint={`Sur ${creditsTotal.toLocaleString("fr-FR")} crédits`} />
        <StatCard index={2} icon={<ShootingStarIcon />} iconColor="success" label="Recommandations" value={reco.items.length.toLocaleString("fr-FR")} hint={reco.cached ? `En mémoire, ${generatedLabel}` : `${COST.recommendations} crédits la génération`} />
        <StatCard index={3} icon={<ChatIcon />} label="Messages de cette discussion" value={messages.length.toLocaleString("fr-FR")} hint={`${COST.chat} crédits par message`} />
      </div>

      {/* Recommandations prioritaires */}
      <Panel
        index={4}
        title={`Priorités ${role?.label.toLowerCase() ?? ""}`}
        subtitle="Chaque conseil cite les chiffres de vos données sur lesquels il s'appuie."
        action={
          <button type="button" onClick={() => loadRecommendations(reco.items.length > 0)} disabled={reco.loading} className={pillButton.ghost}>
            {reco.loading ? "Analyse…" : reco.items.length > 0 ? `Actualiser (${COST.recommendations} crédits)` : "Voir mes priorités"}
          </button>
        }
      >
        {reco.error && <p role="alert" className="mb-3 text-sm text-error-600 dark:text-error-400">{reco.error}</p>}
        {reco.items.length > 0 ? (
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {reco.items.map((r, i) => (
              <li key={`${r.titre}-${i}`} className="flex flex-col gap-3 rounded-[20px] bg-brand-25 p-5 dark:bg-white/[0.04]">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-[15px] font-medium text-gray-900 dark:text-white">{i + 1}. {r.titre}</h3>
                  <StatusPill tone={PRIORITY_TONE[r.priorite]}>{r.priorite}</StatusPill>
                </div>
                {r.chiffres.length > 0 && (
                  <ul className="flex flex-col gap-1.5">
                    {r.chiffres.map((c) => (
                      <li key={c} className="rounded-2xl bg-white px-3 py-2 text-xs text-gray-600 dark:bg-white/[0.06] dark:text-gray-300">{c}</li>
                    ))}
                  </ul>
                )}
                <p className="text-sm leading-relaxed text-gray-700 dark:text-gray-200"><span className="font-medium">À faire : </span>{r.action}</p>
                {r.impact && <p className="text-sm leading-relaxed text-gray-500 dark:text-gray-400"><span className="font-medium">Effet attendu : </span>{r.impact}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <Empty icon={<ShootingStarIcon />} title="Aucune priorité pour l'instant" hint="Lancez l'analyse pour obtenir 3 à 5 recommandations chiffrées pour ce rôle." />
        )}
      </Panel>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Discussion */}
        <Panel index={5} className="lg:col-span-8" title="Discussion" subtitle={`Posez une question à votre conseiller ${role?.label.toLowerCase() ?? ""}.`}>
          <div className="flex h-[26rem] flex-col">
            <div className="flex-1 space-y-3 overflow-y-auto rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
              {messages.length === 0 && (
                <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                  <Empty icon={<ChatIcon />} title="Posez votre première question" hint="Ou choisissez une suggestion ci-dessous." />
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={cx("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                  <div
                    className={cx(
                      "max-w-[85%] whitespace-pre-wrap rounded-[20px] px-4 py-2.5 text-sm leading-relaxed",
                      m.role === "user" ? "bg-brand-500 text-white" : "bg-white text-gray-800 shadow-[0_1px_2px_rgba(16,43,80,0.06)] dark:bg-white/[0.06] dark:text-gray-200"
                    )}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {isPending && (
                <div className="flex justify-start">
                  <div className="rounded-[20px] bg-white px-4 py-2.5 text-sm text-gray-500 dark:bg-white/[0.06]">Réflexion…</div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
            {role && (
              <div className="mt-3 flex flex-wrap gap-2">
                {role.suggestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={isPending}
                    onClick={() => send(q)}
                    className="rounded-full bg-brand-25 px-3.5 py-1.5 text-left text-xs text-brand-700 transition hover:bg-brand-50 disabled:opacity-50 dark:bg-white/[0.05] dark:text-brand-200"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
            >
              <label htmlFor="advisor-question" className="sr-only">
                Votre question
              </label>
              <input
                id="advisor-question"
                value={input}
                maxLength={1000}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Votre question…"
                className="h-11 min-w-0 flex-1 rounded-full border-0 bg-gray-50 px-5 text-sm text-gray-800 outline-none ring-1 ring-transparent transition placeholder:text-gray-400 focus:bg-white focus:ring-brand-400 dark:bg-white/[0.05] dark:text-white"
              />
              <button type="submit" disabled={isPending || !input.trim()} aria-label="Envoyer" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white transition hover:bg-brand-600 disabled:opacity-50 [&_svg]:h-4 [&_svg]:w-4">
                <PaperPlaneIcon aria-hidden="true" />
              </button>
            </form>
          </div>
        </Panel>

        {/* Crédits */}
        <Panel index={6} className="lg:col-span-4" title="Vos crédits" subtitle="Chaque action du conseiller consomme des crédits.">
          <p className="num text-[34px] font-light leading-none text-gray-900 dark:text-white">{balance.toLocaleString("fr-FR")}</p>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">crédits restants</p>
          <div className="mt-4">
            <ProgressLine percent={usedPercent} tone={balance < 10 ? "warning" : "brand"} />
            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
              {used.toLocaleString("fr-FR")} utilisés sur {creditsTotal.toLocaleString("fr-FR")}
            </p>
          </div>
          <ul className="mt-5 flex flex-col gap-2 text-sm">
            {[
              ["Un message", `${COST.chat} crédits`],
              ["Des recommandations", `${COST.recommendations} crédits`],
              ["Un brouillon de dossier", `${COST.dossier} crédits`],
            ].map(([k, v]) => (
              <li key={k} className="flex items-center justify-between rounded-2xl bg-gray-50 px-4 py-2.5 dark:bg-white/[0.03]">
                <span className="text-gray-700 dark:text-gray-200">{k}</span>
                <span className="text-gray-500 dark:text-gray-400">{v}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {roleId === "financier" && (
        <Panel
          index={7}
          title="Brouillon de dossier de financement"
          subtitle="Argumentaire rédigé à partir du moteur de crédit. Relisez-le avant de le transmettre."
          action={
            <button type="button" onClick={handleDossier} disabled={dossier.loading || balance < COST.dossier} className={pillButton.ghost}>
              {dossier.loading ? "Rédaction…" : `Rédiger (${COST.dossier} crédits)`}
            </button>
          }
        >
          {dossier.error && <p role="alert" className="mb-3 text-sm text-error-600 dark:text-error-400">{dossier.error}</p>}
          {dossier.text ? (
            <div className="whitespace-pre-wrap rounded-[18px] bg-brand-25 p-4 text-sm leading-relaxed text-gray-700 dark:bg-white/[0.04] dark:text-gray-200">
              {dossier.text}
              <p className="mt-3 text-xs italic text-gray-500 dark:text-gray-400">{dossier.disclaimer}</p>
            </div>
          ) : (
            <Empty icon={<DollarLineIcon />} title="Aucun brouillon" hint="Utile pour présenter votre activité à une institution financière. La décision lui appartient." />
          )}
        </Panel>
      )}

      <p className="text-center text-xs text-gray-500 dark:text-gray-400">Conseils générés par IA à partir de vos données. Ils ne remplacent ni un comptable ni la décision d&apos;une institution financière.</p>

      <Drawer
        isOpen={rechargeOpen}
        onClose={() => {
          setRechargeOpen(false);
          setRechargeStatus(null);
        }}
        loading={rechargeLoading}
        title="Recharger vos crédits"
        description="Le paiement se fait par mobile money via FlexPay."
      >
        <div className="mb-4">
          <Label htmlFor="advisor-recharge-phone">Numéro Mobile Money</Label>
          <Input id="advisor-recharge-phone" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
        </div>
        <ul className="flex flex-col gap-3">
          {(Object.keys(RECHARGE_PACKS) as RechargePack[]).map((pack) => (
            <li key={pack}>
              <button
                type="button"
                onClick={() => handleRecharge(pack)}
                disabled={rechargeLoading}
                className="flex min-h-14 w-full items-center justify-between rounded-[20px] bg-gray-50 px-5 py-3 text-left transition hover:-translate-y-0.5 hover:bg-brand-25 disabled:opacity-50 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
              >
                <span className="text-[15px] text-gray-900 dark:text-white">{RECHARGE_PACKS[pack].credits} crédits</span>
                <span className="num text-sm text-gray-500 dark:text-gray-400">{RECHARGE_PACKS[pack].usd} USD</span>
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={handleVerify} disabled={rechargeLoading} className={cx(pillButton.ghost, "mt-4 w-full justify-center")}>
          Vérifier le paiement
        </button>
        {rechargeStatus && <p className="mt-4 rounded-2xl bg-brand-50 px-4 py-3 text-sm text-brand-700 dark:bg-white/[0.04] dark:text-brand-200">{rechargeStatus}</p>}
      </Drawer>
    </div>
  );
}
