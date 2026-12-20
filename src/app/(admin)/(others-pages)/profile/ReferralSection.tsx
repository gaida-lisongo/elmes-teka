"use client";

import { useState } from "react";
import RadialStat from "@/components/console/RadialStat";
import StatCard from "@/components/console/StatCard";
import { Panel, ProgressLine, cx, pillButton, rise } from "@/components/console/ui";
import { CheckCircleIcon, CopyIcon, GroupIcon, PaperPlaneIcon, PieChartIcon, ShootingStarIcon, UserIcon } from "@/icons";
import type { ReferralSummary } from "@/lib/payments/pricing";

export interface ReferralRules {
  /** Filleuls payants par palier. */
  step: number;
  /** % gagné à chaque palier. */
  perStep: number;
  /** Plafond de réduction du parrain, en %. */
  max: number;
  /** Réduction offerte au filleul, en %. */
  filleul: number;
}

/**
 * Section « Parrainage » de la page Profil (tenant uniquement).
 * Reprend la logique de ReferralCard (message, WhatsApp, partage natif, copie) dans le langage du kit console.
 */
export default function ReferralSection({ referral, rules, index = 0 }: { referral: ReferralSummary; rules: ReferralRules; index?: number }) {
  const [copied, setCopied] = useState<"message" | "code" | null>(null);
  const message = `Je gère mes boutiques avec ELMES-TEKA. Inscris-toi avec mon code ${referral.code} et profite de ${rules.filleul} % de réduction sur ton premier abonnement : ${referral.shareUrl}`;

  const copy = async (text: string, what: "message" | "code") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "ELMES-TEKA", text: message, url: referral.shareUrl });
      } catch {
        // Partage fermé par l'utilisateur : rien à faire.
      }
      return;
    }
    await copy(message, "message");
  };

  const inStep = referral.maxReached ? rules.step : rules.step - referral.nextStepIn;
  const stepPercent = (inStep / rules.step) * 100;
  const nextReduction = Math.min(referral.currentReduction + rules.perStep, rules.max);

  return (
    <section aria-labelledby="parrainage-titre" id="parrainage" className="flex scroll-mt-24 flex-col gap-4 sm:gap-6">
      <div style={rise(index)} className="platform-rise">
        <h2 id="parrainage-titre" className="text-[22px] font-light tracking-tight text-gray-900 dark:text-white sm:text-[26px]">
          Parrainage
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Vos filleuls ont {rules.filleul} % de réduction sur leur premier abonnement. Vous gagnez {rules.perStep} % de plus tous les {rules.step} filleuls payants, jusqu&apos;à {rules.max} %.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={index + 1} icon={<GroupIcon />} label="Filleuls inscrits" value={referral.totalReferrals.toLocaleString("fr-FR")} hint="Avec votre code" />
        <StatCard index={index + 2} icon={<CheckCircleIcon />} iconColor="success" label="Filleuls payants" value={referral.paidReferrals.toLocaleString("fr-FR")} hint="Abonnement réglé" />
        <StatCard index={index + 3} icon={<PieChartIcon />} iconColor="success" label="Votre réduction" value={`${referral.currentReduction} %`} hint={`Plafond ${rules.max} %`} />
        <StatCard
          index={index + 4}
          icon={<ShootingStarIcon />}
          iconColor="warning"
          label="Palier suivant"
          value={referral.maxReached ? "Atteint" : referral.nextStepIn.toLocaleString("fr-FR")}
          hint={referral.maxReached ? "Réduction maximale" : `${referral.nextStepIn > 1 ? "filleuls payants" : "filleul payant"} pour ${nextReduction} %`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Carte héros : code et partage */}
        <div
          style={rise(index + 5)}
          className="platform-rise relative overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-800 p-6 text-white shadow-[0_24px_50px_-24px_rgba(18,74,153,0.7)] lg:col-span-8"
        >
          <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-white/[0.06]" />
          <div className="relative flex h-full flex-col">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25 [&_svg]:h-5 [&_svg]:w-5">
                <UserIcon aria-hidden="true" />
              </span>
              <p className="text-[15px] text-white/90">Votre code de parrainage</p>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span className="num rounded-2xl border border-dashed border-white/40 bg-white/10 px-4 py-2 font-mono text-[26px] tracking-wider sm:text-[30px]">{referral.code}</span>
              <button
                type="button"
                onClick={() => copy(referral.code, "code")}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-white/15 px-4 text-sm text-white ring-1 ring-white/25 transition hover:bg-white/25"
              >
                <CopyIcon aria-hidden="true" className="h-4 w-4" />
                {copied === "code" ? "Code copié" : "Copier le code"}
              </button>
            </div>

            <div className="mt-6">
              <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
                <span className="text-white/80">{referral.maxReached ? "Réduction maximale atteinte" : `Vers ${nextReduction} % de réduction`}</span>
                <span className="num text-white">
                  {inStep}/{rules.step}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-white transition-[width] duration-700" style={{ width: `${stepPercent}%` }} />
              </div>
            </div>

            <p className="mt-6 rounded-2xl bg-white/10 p-4 text-sm leading-relaxed text-white/85 ring-1 ring-white/15 [overflow-wrap:anywhere]">
              <span className="mb-1 block text-xs text-white/60">Message partagé</span>
              {message}
            </p>

            <div className="mt-auto flex flex-col gap-2 pt-6 sm:flex-row sm:flex-wrap">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(message)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-brand-600 transition hover:bg-brand-25"
              >
                <PaperPlaneIcon aria-hidden="true" className="h-4 w-4" />
                Envoyer par WhatsApp
              </a>
              <button type="button" onClick={share} className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white/15 px-5 text-sm text-white ring-1 ring-white/25 transition hover:bg-white/25">
                <PaperPlaneIcon aria-hidden="true" className="h-4 w-4" />
                Partager
              </button>
              <button type="button" onClick={() => copy(message, "message")} className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white/15 px-5 text-sm text-white ring-1 ring-white/25 transition hover:bg-white/25">
                <CopyIcon aria-hidden="true" className="h-4 w-4" />
                {copied === "message" ? "Message copié" : "Copier le message"}
              </button>
            </div>
          </div>
        </div>

        {/* Jauge : progression dans le palier en cours */}
        <Panel index={index + 6} className="lg:col-span-4" title="Progression" subtitle={referral.maxReached ? `Vous avez atteint ${rules.max} %.` : `Palier de ${rules.step} filleuls payants.`}>
          <div className="flex flex-col items-center">
            <RadialStat percent={stepPercent} label={referral.maxReached ? "Maximum" : "Palier en cours"} gauge size={240} />
            <div className="mt-2 w-full">
              <div className="mb-1.5 flex justify-between text-xs text-gray-500 dark:text-gray-400">
                <span>Réduction actuelle</span>
                <span className="num text-gray-900 dark:text-white">
                  {referral.currentReduction} % / {rules.max} %
                </span>
              </div>
              <ProgressLine percent={(referral.currentReduction / rules.max) * 100} tone="success" />
            </div>
            <p className={cx("mt-4 text-center text-sm text-gray-500 dark:text-gray-400")}>
              {referral.totalReferrals === 0
                ? "Partagez votre code : chaque inscription apparaîtra ici."
                : `${referral.totalReferrals - referral.paidReferrals} ${referral.totalReferrals - referral.paidReferrals > 1 ? "filleuls n'ont" : "filleul n'a"} pas encore payé.`}
            </p>
            {referral.totalReferrals === 0 && (
              <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className={cx(pillButton.ghost, "mt-4")}>
                Inviter un entrepreneur
              </a>
            )}
          </div>
        </Panel>
      </div>
    </section>
  );
}
