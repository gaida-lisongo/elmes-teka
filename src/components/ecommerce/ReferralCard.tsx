"use client";

import { useState } from "react";
import { CopyIcon, PaperPlaneIcon, AngleDownIcon } from "@/icons";
import type { ReferralSummary } from "@/lib/payments/pricing";

const secondaryButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 text-body font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:bg-white/[0.04] dark:text-gray-300";

/** Parrainage : replié par défaut, une ligne suffit tant qu'on n'en a pas besoin. */
export default function ReferralCard({ referral }: { referral: ReferralSummary }) {
  const [copied, setCopied] = useState(false);
  const message = `Je gère mes boutiques avec ELMES-TEKA. Inscris-toi avec mon code ${referral.code} et profite de 10 % de réduction sur ton premier abonnement : ${referral.shareUrl}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "ELMES-TEKA", text: message, url: referral.shareUrl });
        return;
      } catch {
        return;
      }
    }
    await copy();
  };

  return (
    <details className="group rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-5 py-3 text-body font-medium text-gray-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-white/90 sm:px-6 [&::-webkit-details-marker]:hidden">
        <span>
          Parrainage
          <span className="ml-2 font-normal tabular-nums text-gray-600 dark:text-gray-400">
            Code {referral.code} · {referral.paidReferrals} filleul
            {referral.paidReferrals > 1 ? "s" : ""} payant
            {referral.paidReferrals > 1 ? "s" : ""}
          </span>
        </span>
        <AngleDownIcon
          aria-hidden="true"
          className="size-5 shrink-0 text-gray-500 transition-transform group-open:rotate-180"
        />
      </summary>

      <div className="flex flex-col gap-4 border-t border-gray-100 px-5 py-4 dark:border-gray-800 sm:px-6">
        <p className="text-body text-gray-700 dark:text-gray-300">
          Vos filleuls ont 10 % de réduction. Vous gagnez 5 % de plus tous les 5 filleuls
          payants, jusqu&apos;à 50 %.
        </p>
        <dl className="grid grid-cols-3 gap-4 text-body">
          <div>
            <dt className="text-gray-600 dark:text-gray-400">Inscrits</dt>
            <dd className="font-semibold tabular-nums text-gray-800 dark:text-white/90">
              {referral.totalReferrals}
            </dd>
          </div>
          <div>
            <dt className="text-gray-600 dark:text-gray-400">Payants</dt>
            <dd className="font-semibold tabular-nums text-gray-800 dark:text-white/90">
              {referral.paidReferrals}
            </dd>
          </div>
          <div>
            <dt className="text-gray-600 dark:text-gray-400">Votre réduction</dt>
            <dd className="font-semibold tabular-nums text-success-700 dark:text-success-400">
              {referral.currentReduction} %
            </dd>
          </div>
        </dl>
        {!referral.maxReached && (
          <p className="text-body tabular-nums text-gray-600 dark:text-gray-400">
            Encore {referral.nextStepIn} filleul{referral.nextStepIn > 1 ? "s" : ""} payant
            {referral.nextStepIn > 1 ? "s" : ""} pour gagner 5 % de plus.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 text-body font-medium text-white hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
          >
            <PaperPlaneIcon aria-hidden="true" className="size-4" /> Envoyer par WhatsApp
          </a>
          <button type="button" onClick={share} className={secondaryButton}>
            <PaperPlaneIcon aria-hidden="true" className="size-4" /> Partager
          </button>
          <button type="button" onClick={copy} className={secondaryButton}>
            <CopyIcon
              aria-hidden="true"
              className={`size-4 ${copied ? "text-success-500" : ""}`}
            />
            {copied ? "Message copié" : "Copier le message"}
          </button>
        </div>
      </div>
    </details>
  );
}
