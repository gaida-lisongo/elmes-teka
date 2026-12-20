"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { completeOnboarding, saveTenantActivity } from "@/actions/onboarding.actions";
import type { TenantActivity } from "@/lib/tenant/activity";
import { CheckLineIcon, ArrowRightIcon } from "@/icons";
import {
  StepAgents,
  StepDone,
  StepProducts,
  type OnbAgent,
  type OnbProduct,
} from "./OnboardingSteps";

const TOTAL_STEPS = 5;

type ActivityValue = TenantActivity | "";

const ACTIVITY_OPTIONS = [
  { value: "COMMERCE" as const, label: "Commerce", desc: "Achat et revente de biens" },
  { value: "SERVICE" as const, label: "Service", desc: "Prestations et conseils" },
  { value: "MIXTE" as const, label: "Mixte", desc: "Commerce et services" },
];

const STEP_LABELS = ["Bienvenue", "Activité", "Articles", "Personnel", "Terminé"] as const;


/**
 * Menu des étapes. Téléphone : étape en cours + barre segmentée.
 * Écran large : étapes numérotées ; les étapes déjà faites sont cliquables.
 */
function Stepper({ step, onJump, disabled }: { step: number; onJump: (s: number) => void; disabled: boolean }) {
  return (
    <nav aria-label="Étapes de la configuration" className="mb-6 sm:mb-8">
      <div className="sm:hidden">
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <p className="text-body font-semibold text-gray-800 dark:text-white">{STEP_LABELS[step - 1]}</p>
          <span className="shrink-0 text-body font-medium text-brand-500">
            Étape {step} sur {TOTAL_STEPS}
          </span>
        </div>
        <div className="flex gap-1.5" aria-hidden>
          {STEP_LABELS.map((label, i) => (
            <span
              key={label}
              className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                i < step ? "bg-brand-500" : "bg-gray-200 dark:bg-gray-700"
              }`}
            />
          ))}
        </div>
      </div>

      <ol className="hidden items-start sm:flex">
        {STEP_LABELS.map((label, i) => {
          const n = i + 1;
          const done = n < step;
          const current = n === step;
          return (
            <li key={label} className="relative flex flex-1 flex-col items-center">
              {i > 0 && (
                <span
                  aria-hidden
                  className={`absolute right-1/2 top-[22px] h-0.5 w-full -translate-y-1/2 transition-colors duration-300 ${
                    n <= step ? "bg-brand-500" : "bg-gray-200 dark:bg-gray-700"
                  }`}
                />
              )}
              <button
                type="button"
                onClick={() => onJump(n)}
                disabled={!done || disabled}
                aria-current={current ? "step" : undefined}
                aria-label={`Étape ${n} : ${label}`}
                className={`relative z-10 flex h-11 w-11 items-center justify-center rounded-full text-body font-semibold transition-all duration-300 ${
                  done
                    ? "bg-brand-500 text-white hover:bg-brand-600"
                    : current
                    ? "bg-white text-brand-500 ring-2 ring-brand-500 dark:bg-gray-900"
                    : "bg-gray-100 text-gray-400 dark:bg-gray-800"
                } disabled:cursor-default`}
              >
                {done ? <CheckLineIcon className="h-4 w-4" /> : n}
              </button>
              <span
                className={`mt-2 text-center text-body leading-tight ${
                  current ? "font-semibold text-gray-800 dark:text-white" : "text-gray-500"
                }`}
              >
                {label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function StepWelcome({ onNext }: { onNext: () => void }) {
  return (
    <div className="flex flex-col items-center py-4 text-center sm:py-8">
      <h2 data-step-title tabIndex={-1} className="mb-3 text-section font-bold text-gray-800 outline-none dark:text-white">
        Bienvenue sur ELMES-TEKA
      </h2>
      <p className="mb-8 max-w-md text-gray-500 dark:text-gray-400">
        Ajoutez vos premiers articles et, si vous le souhaitez, votre personnel. Cela prend quelques minutes. Ensuite, un plan ouvre vos boutiques, votre stock et vos ventes.
      </p>
      <button
        onClick={onNext}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-500 px-6 py-3 font-semibold text-white transition-colors hover:bg-brand-600 sm:w-auto"
      >
        Commencer <ArrowRightIcon className="h-4 w-4" />
      </button>
    </div>
  );
}

function StepActivity({
  value,
  onChange,
  onNext,
  onBack,
  loading,
  error,
}: {
  value: ActivityValue;
  onChange: (v: ActivityValue) => void;
  onNext: () => void;
  onBack: () => void;
  loading: boolean;
  error: string;
}) {
  return (
    <div>
      <h2 data-step-title tabIndex={-1} className="mb-1 text-section font-bold text-gray-800 outline-none dark:text-white">
        Votre activité
      </h2>
      <p className="mb-6 text-body text-gray-500">Quel type d&apos;activité exercez-vous ?</p>
      <div className="space-y-3">
        {ACTIVITY_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`w-full rounded-xl border-2 px-4 py-3.5 text-left transition-all ${
              value === opt.value
                ? "border-brand-500 bg-brand-50 dark:border-brand-400 dark:bg-brand-500/10"
                : "border-gray-200 bg-white hover:border-brand-300 dark:border-gray-700 dark:bg-white/[0.03]"
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-gray-800 dark:text-white">{opt.label}</p>
                <p className="text-body text-gray-500">{opt.desc}</p>
              </div>
              {value === opt.value && (
                <CheckLineIcon className="h-5 w-5 text-brand-500" />
              )}
            </div>
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-error-50 px-3 py-2 text-body text-error-600 dark:bg-error-500/10 dark:text-error-400">
          {error}
        </p>
      )}
      {!value && <p className="mt-3 text-body text-gray-500">Choisissez une activité pour continuer.</p>}
      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row">
        <button onClick={onBack} disabled={loading} className="min-h-12 rounded-xl border border-gray-200 px-5 py-2.5 text-body font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 disabled:opacity-50">
          Retour
        </button>
        <button
          onClick={onNext}
          disabled={!value || loading}
          className="min-h-12 flex-1 rounded-xl bg-brand-500 py-2.5 text-body font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
        >
          {loading ? "Enregistrement en cours…" : "Continuer"}
        </button>
      </div>
    </div>
  );
}

export default function OnboardingClient({
  initialActivity,
  initialProducts,
  initialAgents,
}: {
  initialActivity: ActivityValue;
  initialProducts: OnbProduct[];
  initialAgents: OnbAgent[];
}) {
  const router = useRouter();
  /* Reprise là où le client s'était arrêté. */
  const [step, setStep] = useState(() =>
    !initialActivity ? 1 : initialProducts.length === 0 ? 3 : 4,
  );
  const [activity, setActivity] = useState<ActivityValue>(initialActivity);
  const [activityError, setActivityError] = useState("");
  const [finishError, setFinishError] = useState("");
  const [products, setProducts] = useState(initialProducts);
  const [agents, setAgents] = useState(initialAgents);
  const [isSaving, startSaving] = useTransition();
  const [isFinishing, startFinishing] = useTransition();

  /* Après chaque changement d'étape, le focus passe au titre pour le clavier et les lecteurs d'écran. */
  const panelRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    panelRef.current?.querySelector<HTMLElement>("[data-step-title]")?.focus();
  }, [step]);

  const next = () => setStep((s) => Math.min(s + 1, TOTAL_STEPS));
  const back = () => setStep((s) => Math.max(s - 1, 1));

  const chooseActivity = () => {
    if (!activity) return;
    setActivityError("");
    startSaving(async () => {
      const res = await saveTenantActivity(activity);
      if (res.success) next();
      else setActivityError(res.message);
    });
  };

  const finish = (destination: "/annees" | "/dashboard") => {
    setFinishError("");
    startFinishing(async () => {
      const res = await completeOnboarding();
      if (res.success) router.replace(destination);
      else setFinishError(res.message);
    });
  };

  return (
    <div className="flex justify-center sm:min-h-[calc(100vh-140px)] sm:items-center sm:py-6">
      <div className="w-full max-w-xl rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-8">
        <Stepper step={step} onJump={setStep} disabled={isSaving || isFinishing} />
        <div ref={panelRef}>
        {step === 1 && <StepWelcome onNext={next} />}
        {step === 2 && (
          <StepActivity value={activity} onChange={setActivity} onNext={chooseActivity} onBack={back} loading={isSaving} error={activityError} />
        )}
        {step === 3 && (
          <StepProducts products={products} onAdded={(p) => setProducts((l) => [...l, p])} onNext={next} onBack={back} />
        )}
        {step === 4 && (
          <StepAgents agents={agents} onAdded={(a) => setAgents((l) => [...l, a])} onNext={next} onBack={back} />
        )}
        {step === 5 && (
          <StepDone products={products.length} agents={agents.length} onFinish={finish} onBack={back} busy={isFinishing} error={finishError} />
        )}
        </div>
      </div>
    </div>
  );
}
