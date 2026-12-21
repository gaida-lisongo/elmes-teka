"use client";

import { useState, useRef, useEffect, useTransition } from "react";
import { sendChatMessage, getRecommendations, generateEnrichedDossier } from "@/actions/advisor.actions";
import { initiateRecharge } from "@/actions/credits.actions";
import { Empty, PageHeader, Panel, ProgressLine, cx, pillButton } from "@/components/console/ui";
import StatCard from "@/components/console/StatCard";
import { Drawer } from "@/components/ui/drawer";
import { BoltIcon, ChatIcon, DollarLineIcon, PaperPlaneIcon, ShootingStarIcon } from "@/icons";

type Message = { role: "user" | "assistant"; content: string };

const RECHARGE_PACKS = [
  { label: "50 crédits", pack: "50cr" as const, usd: 2 },
  { label: "200 crédits", pack: "200cr" as const, usd: 6 },
  { label: "500 crédits", pack: "500cr" as const, usd: 12 },
];

const CRUMBS = [{ label: "Tableau de bord", href: "/dashboard" }, { label: "Bilan" }, { label: "Conseiller" }];

export default function AdvisorClient({ anneeId, creditsTotal, creditsUsed }: { anneeId: string; creditsTotal: number; creditsUsed: number }) {
  const [total] = useState(creditsTotal);
  const [used, setUsed] = useState(creditsUsed);
  const balance = total - used;

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isPending, startTransition] = useTransition();
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [rechargeStatus, setRechargeStatus] = useState<string | null>(null);
  const [rechargeLoading, setRechargeLoading] = useState(false);
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [recoLoading, setRecoLoading] = useState(false);
  const [recoError, setRecoError] = useState<string | null>(null);
  const [dossierLoading, setDossierLoading] = useState(false);
  const [dossierError, setDossierError] = useState<string | null>(null);
  const [dossierText, setDossierText] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages]);

  function deduct(cost: number) {
    setUsed((prev) => prev + cost);
  }

  function handleSend() {
    if (!input.trim() || isPending) return;
    if (balance < 2) {
      setRechargeOpen(true);
      return;
    }
    const userMsg = input.trim();
    setInput("");
    const history = messages.slice(-18);
    setMessages((prev) => [...prev, { role: "user", content: userMsg }]);
    startTransition(async () => {
      const result = await sendChatMessage(anneeId, userMsg, history.map((m) => ({ role: m.role, content: m.content })));
      if (result.success) {
        setMessages((prev) => [...prev, { role: "assistant", content: result.data.reply }]);
        deduct(2);
      } else {
        setMessages((prev) => [...prev, { role: "assistant", content: `Erreur : ${result.message}` }]);
      }
    });
  }

  async function handleGetRecommendations() {
    if (balance < 5) {
      setRechargeOpen(true);
      return;
    }
    setRecoLoading(true);
    setRecoError(null);
    const result = await getRecommendations(anneeId);
    setRecoLoading(false);
    if (result.success) {
      setRecommendations(result.data.recommendations);
      deduct(5);
    } else {
      setRecoError(result.message);
    }
  }

  async function handleGenerateDossier() {
    if (balance < 10) {
      setRechargeOpen(true);
      return;
    }
    setDossierLoading(true);
    setDossierError(null);
    const result = await generateEnrichedDossier(anneeId);
    setDossierLoading(false);
    if (result.success) {
      setDossierText(result.data.dossier);
      deduct(10);
    } else {
      setDossierError(result.message);
    }
  }

  async function handleRecharge(pack: (typeof RECHARGE_PACKS)[number]) {
    setRechargeLoading(true);
    setRechargeStatus("Redirection vers FlexPay…");
    const result = await initiateRecharge(anneeId, pack.pack);
    setRechargeLoading(false);
    setRechargeStatus(result.success ? `Paiement initié. Référence : ${result.data.orderNumber}` : `Erreur : ${result.message}`);
  }

  const usedPercent = total > 0 ? (used / total) * 100 : 0;

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        crumbs={CRUMBS}
        title="Conseiller"
        subtitle="Posez vos questions commerciales et obtenez des recommandations tirées de vos propres chiffres."
        actions={
          <button type="button" onClick={() => setRechargeOpen(true)} className={pillButton.primary}>
            <span className={pillButton.primaryIcon}>
              <BoltIcon aria-hidden="true" />
            </span>
            Recharger mes crédits
          </button>
        }
      />

      {/* 1. Résumé */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={1} icon={<BoltIcon />} label="Crédits disponibles" value={balance.toLocaleString("fr-FR")} hint={`Sur ${total.toLocaleString("fr-FR")} crédits`} />
        <StatCard index={2} icon={<ChatIcon />} label="Messages de cette discussion" value={`${messages.length}/20`} hint="2 crédits par message" />
        <StatCard index={3} icon={<ShootingStarIcon />} iconColor="success" label="Recommandations" value={recommendations.length.toLocaleString("fr-FR")} hint="5 crédits la génération" />
        <StatCard index={4} icon={<DollarLineIcon />} iconColor="warning" label="Dossier de financement" value={dossierText ? "Prêt" : "—"} hint="10 crédits la génération" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Discussion */}
        <Panel index={5} className="lg:col-span-8" title="Discussion" subtitle="Le conseiller répond à partir des chiffres de votre exercice.">
          <div className="flex h-[26rem] flex-col">
            <div className="flex-1 space-y-3 overflow-y-auto rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
              {messages.length === 0 && <Empty icon={<ChatIcon />} title="Posez votre première question" hint="Par exemple : quel produit dois-je réapprovisionner en priorité ?" />}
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
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
            >
              <label htmlFor="advisor-question" className="sr-only">
                Votre question
              </label>
              <input
                id="advisor-question"
                value={input}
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
              {used.toLocaleString("fr-FR")} utilisés sur {total.toLocaleString("fr-FR")}
            </p>
          </div>
          <ul className="mt-5 flex flex-col gap-2 text-sm">
            {[
              ["Un message", "2 crédits"],
              ["Des recommandations", "5 crédits"],
              ["Un dossier de financement", "10 crédits"],
            ].map(([k, v]) => (
              <li key={k} className="flex items-center justify-between rounded-2xl bg-gray-50 px-4 py-2.5 dark:bg-white/[0.03]">
                <span className="text-gray-700 dark:text-gray-200">{k}</span>
                <span className="text-gray-500 dark:text-gray-400">{v}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {/* Résultats détaillés */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
        <Panel
          index={7}
          title="Recommandations"
          subtitle="Tirées de vos ventes, de votre stock et de vos dépenses."
          action={
            <button type="button" onClick={handleGetRecommendations} disabled={recoLoading || balance < 5} className={pillButton.ghost}>
              {recoLoading ? "Analyse…" : "Générer (5 crédits)"}
            </button>
          }
        >
          {recoError && <p role="alert" className="mb-3 text-sm text-error-600 dark:text-error-400">{recoError}</p>}
          {recommendations.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {recommendations.map((rec, i) => (
                <li key={i} className="rounded-[18px] bg-brand-25 p-4 text-sm text-gray-700 dark:bg-white/[0.04] dark:text-gray-200">
                  {rec}
                </li>
              ))}
            </ul>
          ) : (
            <Empty icon={<ShootingStarIcon />} title="Aucune recommandation pour l'instant" hint="Lancez une génération pour obtenir des conseils basés sur vos données." />
          )}
        </Panel>

        <Panel
          index={8}
          title="Dossier de financement enrichi"
          subtitle="Texte rédigé à partir de vos données : score indicatif, non contractuel."
          action={
            <button type="button" onClick={handleGenerateDossier} disabled={dossierLoading || balance < 10} className={pillButton.ghost}>
              {dossierLoading ? "Génération…" : "Générer (10 crédits)"}
            </button>
          }
        >
          {dossierError && <p role="alert" className="mb-3 text-sm text-error-600 dark:text-error-400">{dossierError}</p>}
          {dossierText ? (
            <div className="whitespace-pre-wrap rounded-[18px] bg-brand-25 p-4 text-sm leading-relaxed text-gray-700 dark:bg-white/[0.04] dark:text-gray-200">
              {dossierText}
              <p className="mt-3 text-xs italic text-gray-500 dark:text-gray-400">Ce score est indicatif et calculé de façon déterministe. Il ne constitue pas une décision de crédit.</p>
            </div>
          ) : (
            <Empty icon={<DollarLineIcon />} title="Aucun dossier généré" hint="Utile pour présenter votre activité à une institution de microfinance." />
          )}
        </Panel>
      </div>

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
        <ul className="flex flex-col gap-3">
          {RECHARGE_PACKS.map((pack) => (
            <li key={pack.pack}>
              <button
                type="button"
                onClick={() => handleRecharge(pack)}
                disabled={rechargeLoading}
                className="flex min-h-14 w-full items-center justify-between rounded-[20px] bg-gray-50 px-5 py-3 text-left transition hover:-translate-y-0.5 hover:bg-brand-25 disabled:opacity-50 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
              >
                <span className="text-[15px] text-gray-900 dark:text-white">{pack.label}</span>
                <span className="num text-sm text-gray-500 dark:text-gray-400">{pack.usd} USD</span>
              </button>
            </li>
          ))}
        </ul>
        {rechargeStatus && <p className="mt-4 rounded-2xl bg-brand-25 px-4 py-3 text-sm text-brand-700 dark:bg-white/[0.04] dark:text-brand-200">{rechargeStatus}</p>}
      </Drawer>
    </div>
  );
}
