"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { completeOnboarding, saveTenantActivity } from "@/actions/onboarding.actions";
import { InlineStat, PageHeader, Panel, cx, rise } from "@/components/console/ui";
import type { TenantActivity } from "@/lib/tenant/activity";
import { BoxCubeIcon, CalenderIcon, CheckLineIcon, GroupIcon, LockIcon, TaskIcon } from "@/icons";
import { StepActivity, StepAgents, StepPlan, StepProducts, type OnbAgent, type OnbProduct } from "./OnboardingSteps";

type ActivityValue = TenantActivity | "";
type StepId = "activity" | "products" | "agents" | "plan";

const ACTIVITY_LABEL: Record<TenantActivity, string> = { COMMERCE: "Commerce", SERVICE: "Service", MIXTE: "Mixte" };

/** Ce qui s'ouvre une fois le plan payé : ces pages sont verrouillées avant (voir le menu). */
const AFTER_PLAN = [
  { title: "Créer votre boutique", hint: "Le point de vente où l'on vend." },
  { title: "Affecter vos vendeurs", hint: "Chaque vendeur travaille dans sa boutique." },
  { title: "Mettre le stock", hint: "Les quantités disponibles par boutique." },
  { title: "Vendre", hint: "Vos vendeurs enregistrent les ventes, vous les suivez." },
];

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

interface StepInfo {
  id: StepId;
  title: string;
  detail: string;
  status: string;
  icon: ReactNode;
  done: boolean;
  open: boolean;
}

/** Carte d'une étape : on voit ce qui est fait, ce qui reste, et on y va d'un clic. */
function StepCard({ step, number, current, disabled, onSelect }: { step: StepInfo; number: number; current: boolean; disabled: boolean; onSelect: () => void }) {
  return (
    <li style={rise(number)} className="platform-rise">
      <button
        type="button"
        onClick={onSelect}
        disabled={disabled || !step.open}
        aria-current={current ? "step" : undefined}
        className={cx(
          "flex h-full w-full flex-col items-start rounded-[22px] p-4 text-left shadow-[0_1px_2px_rgba(16,43,80,0.04),0_8px_24px_-12px_rgba(16,43,80,0.08)] transition dark:shadow-none sm:p-5",
          current
            ? "bg-white ring-2 ring-brand-500 dark:bg-white/[0.08] dark:ring-brand-400"
            : "bg-white enabled:hover:-translate-y-0.5 enabled:hover:bg-brand-25 dark:bg-white/[0.04] dark:enabled:hover:bg-white/[0.07]",
          !step.open && !step.done && "opacity-60"
        )}
      >
        <span className="flex w-full items-center justify-between gap-2">
          <span
            className={cx(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-full [&_svg]:h-5 [&_svg]:w-5",
              step.done ? "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400" : "bg-brand-50 text-brand-500 dark:bg-brand-400/15 dark:text-brand-300"
            )}
          >
            {step.done ? <CheckLineIcon aria-hidden="true" /> : step.icon}
          </span>
          <span className="num text-[28px] font-light leading-none text-gray-300 dark:text-white/20" aria-hidden="true">
            {number}
          </span>
        </span>
        <span className="mt-3 text-[15px] leading-5 text-gray-900 dark:text-white">{step.title}</span>
        <span className="mt-1 line-clamp-2 text-xs text-gray-500 dark:text-gray-400">{step.detail}</span>
        <span
          className={cx(
            "mt-3 text-xs font-medium",
            step.done ? "text-success-700 dark:text-success-400" : current ? "text-brand-600 dark:text-brand-300" : "text-gray-500 dark:text-gray-400"
          )}
        >
          {step.status}
        </span>
      </button>
    </li>
  );
}

export default function OnboardingClient({
  initialActivity,
  initialProducts,
  initialAgents,
  startingPriceUsd,
}: {
  initialActivity: ActivityValue;
  initialProducts: OnbProduct[];
  initialAgents: OnbAgent[];
  startingPriceUsd: number;
}) {
  const router = useRouter();
  /* Reprise là où le client s'était arrêté. */
  const [step, setStep] = useState<StepId>(() =>
    !initialActivity ? "activity" : initialProducts.length === 0 ? "products" : initialAgents.length === 0 ? "agents" : "plan"
  );
  const [activity, setActivity] = useState<ActivityValue>(initialActivity);
  const [savedActivity, setSavedActivity] = useState<ActivityValue>(initialActivity);
  const [activityError, setActivityError] = useState("");
  const [finishError, setFinishError] = useState("");
  const [products, setProducts] = useState(initialProducts);
  const [agents, setAgents] = useState(initialAgents);
  const [isSaving, startSaving] = useTransition();
  const [isFinishing, startFinishing] = useTransition();

  /* Après chaque changement d'étape, le focus passe au titre pour le clavier et les lecteurs d'écran. */
  const panelRef = useRef<HTMLDivElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    panelRef.current?.querySelector<HTMLElement>("[data-step-title]")?.focus();
  }, [step]);

  const chooseActivity = () => {
    if (!activity) return;
    setActivityError("");
    startSaving(async () => {
      const res = await saveTenantActivity(activity);
      if (!res.success) return setActivityError(res.message);
      setSavedActivity(activity);
      setStep("products");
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

  const ready = Boolean(savedActivity) && products.length > 0;
  const steps: StepInfo[] = [
    {
      id: "activity",
      title: "Votre activité",
      detail: savedActivity ? ACTIVITY_LABEL[savedActivity] : "Commerce, service ou les deux.",
      status: savedActivity ? "Fait" : "À faire",
      icon: <TaskIcon aria-hidden="true" />,
      done: Boolean(savedActivity),
      open: true,
    },
    {
      id: "products",
      title: "Vos articles",
      detail: products.length ? plural(products.length, "article ajouté", "articles ajoutés") : "Ce que vous vendez, avec son prix.",
      status: products.length ? "Fait" : "À faire",
      icon: <BoxCubeIcon aria-hidden="true" />,
      done: products.length > 0,
      open: Boolean(savedActivity),
    },
    {
      id: "agents",
      title: "Vos vendeurs",
      detail: agents.length ? plural(agents.length, "compte créé", "comptes créés") : "Les personnes qui vendent pour vous.",
      status: agents.length ? "Fait" : "Facultatif",
      icon: <GroupIcon aria-hidden="true" />,
      done: agents.length > 0,
      open: ready,
    },
    {
      id: "plan",
      title: "Votre plan",
      detail: "Il ouvre votre exercice, la boutique et les ventes.",
      status: "À faire",
      icon: <CalenderIcon aria-hidden="true" />,
      done: false,
      open: ready,
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        eyebrow="Bienvenue sur ELMES-TEKA"
        title="Préparons votre commerce"
        subtitle="Quelques étapes avant votre première vente. Ce que vous saisissez est enregistré : vous pouvez vous arrêter et revenir."
        aside={<InlineStat icon={<CheckLineIcon />} label="Étapes faites" value={`${doneCount} sur ${steps.length}`} />}
      />

      <nav aria-label="Étapes de la configuration">
        <ol className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {steps.map((s, i) => (
            <StepCard key={s.id} step={s} number={i + 1} current={s.id === step} disabled={isSaving || isFinishing} onSelect={() => setStep(s.id)} />
          ))}
        </ol>
      </nav>

      <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-12">
        <div ref={panelRef} className="lg:col-span-8">
          <Panel index={5}>
            {step === "activity" && (
              <StepActivity value={activity} onChange={setActivity} onNext={chooseActivity} loading={isSaving} error={activityError} />
            )}
            {step === "products" && (
              <StepProducts products={products} onAdded={(p) => setProducts((l) => [...l, p])} onNext={() => setStep("agents")} onBack={() => setStep("activity")} />
            )}
            {step === "agents" && (
              <StepAgents agents={agents} onAdded={(a) => setAgents((l) => [...l, a])} onNext={() => setStep("plan")} onBack={() => setStep("products")} />
            )}
            {step === "plan" && (
              <StepPlan startingPriceUsd={startingPriceUsd} onFinish={finish} onBack={() => setStep("agents")} busy={isFinishing} error={finishError} />
            )}
          </Panel>
        </div>

        <section
          style={rise(6)}
          aria-labelledby="apres-plan"
          className="platform-rise relative overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-800 p-6 text-white shadow-[0_24px_50px_-24px_rgba(18,74,153,0.7)] lg:col-span-4"
        >
          <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
          <div className="relative">
            <p className="text-sm text-white/75">Ensuite, avec votre plan</p>
            <h2 id="apres-plan" className="mt-1 text-[17px] font-normal">
              De la boutique à la première vente
            </h2>
            <ul className="mt-5 flex flex-col gap-4">
              {AFTER_PLAN.map((item) => (
                <li key={item.title} className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/20 [&_svg]:h-4 [&_svg]:w-4">
                    <LockIcon aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[15px] leading-5">{item.title}</span>
                    <span className="mt-0.5 block text-xs text-white/70">{item.hint}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
