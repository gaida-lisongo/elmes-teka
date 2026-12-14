"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Plan } from "@/lib/payments/plans";
import { PLANS } from "@/lib/payments/plans";
import { createAnnee, previewSubscriptionPrice } from "@/actions/annees.actions";
import type { SubscriptionPrice } from "@/lib/payments/pricing";
import Alert from "@/components/ui/alert/Alert";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { CheckLineIcon, ArrowRightIcon, BoltIcon } from "@/icons";
import { formatAmount, isCurrency } from "@/lib/utils/money";

const TOTAL_STEPS = 6;

interface WizardData {
  activityType: "COMMERCE" | "SERVICE" | "MIXTE" | "";
  debut: string;
  fin: string;
  plan: Plan;
  phone: string;
}

/* Même règle que createAnnee côté serveur, qui reste seul juge. */
function phoneError(phone: string): string | null {
  const value = phone.trim();
  if (value.length < 8 || !/^\+?[0-9 ]+$/.test(value)) {
    return "Saisissez un numéro Mobile Money valide, par exemple +243 81 234 5678.";
  }
  return null;
}

function formatPrice(price: SubscriptionPrice, amount = price.amount) {
  return isCurrency(price.currency)
    ? formatAmount(amount, price.currency)
    : `${amount} ${price.currency}`;
}

const ACTIVITY_OPTIONS = [
  { value: "COMMERCE" as const, label: "Commerce", desc: "Achat et revente de biens" },
  { value: "SERVICE" as const, label: "Service", desc: "Prestations et conseils" },
  { value: "MIXTE" as const, label: "Mixte", desc: "Commerce et services" },
];

const PACK_OPTIONS: { plan: Plan; price: number; highlight?: boolean; features: string[] }[] = [
  {
    plan: "STARTER",
    price: 50,
    features: ["Ventes, stocks et clients", "Dépenses", "Tableau de bord essentiel", "1 boutique"],
  },
  {
    plan: "BUSINESS",
    price: 120,
    highlight: true,
    features: ["Tout Starter", "Multi-boutiques", "Analyses statistiques", "Exports Excel et dossier PDF"],
  },
  {
    plan: "PREMIUM",
    price: 200,
    features: ["Tout Business", "Conseiller IA", "Crédits IA rechargeables via Mobile Money"],
  },
];

const STEP_LABELS = ["Bienvenue", "Activité", "Exercice", "Formule", "Paiement", "Confirmation"] as const;

/**
 * Menu des étapes. Téléphone : étape en cours + barre segmentée.
 * Écran large : six étapes numérotées ; les étapes déjà faites sont cliquables.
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
      <h2 className="mb-3 text-section font-bold text-gray-800 dark:text-white">
        Bienvenue sur ELMES-TEKA
      </h2>
      <p className="mb-8 max-w-md text-gray-500 dark:text-gray-400">
        Configurez votre espace de gestion commerciale en quelques étapes.
        Ce processus prend moins de 2 minutes.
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
}: {
  value: WizardData["activityType"];
  onChange: (v: WizardData["activityType"]) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  return (
    <div>
      <h2 className="mb-1 text-section font-bold text-gray-800 dark:text-white">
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
      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row">
        <button onClick={onBack} className="min-h-12 rounded-xl border border-gray-200 px-5 py-2.5 text-body font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300">
          Retour
        </button>
        <button
          onClick={onNext}
          disabled={!value}
          className="min-h-12 flex-1 rounded-xl bg-brand-500 py-2.5 text-body font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
        >
          Continuer
        </button>
      </div>
    </div>
  );
}

function StepExercise({
  debut,
  fin,
  onChange,
  onNext,
  onBack,
}: {
  debut: string;
  fin: string;
  onChange: (field: "debut" | "fin", val: string) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const error =
    debut && fin && new Date(fin) <= new Date(debut)
      ? "La date de fin doit être après la date de début."
      : null;
  const valid = debut && fin && !error;

  return (
    <div>
      <h2 className="mb-1 text-section font-bold text-gray-800 dark:text-white">
        Votre premier exercice
      </h2>
      <p className="mb-6 text-body text-gray-500">
        Un exercice comptable couvre généralement une année civile.
      </p>
      <div className="space-y-4">
        <div>
          <label htmlFor="onboarding-debut" className="mb-1.5 block text-body font-medium text-gray-700 dark:text-gray-300">
            Date de début
          </label>
          <input
            id="onboarding-debut"
            type="date"
            value={debut}
            onChange={(e) => onChange("debut", e.target.value)}
            className="min-h-11 w-full rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-body dark:border-gray-700 dark:bg-gray-900 dark:text-white"
          />
        </div>
        <div>
          <label htmlFor="onboarding-fin" className="mb-1.5 block text-body font-medium text-gray-700 dark:text-gray-300">
            Date de fin
          </label>
          <input
            id="onboarding-fin"
            type="date"
            value={fin}
            onChange={(e) => onChange("fin", e.target.value)}
            className="min-h-11 w-full rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-body dark:border-gray-700 dark:bg-gray-900 dark:text-white"
          />
        </div>
        {error && <p role="alert" className="text-body text-error-600">{error}</p>}
      </div>
      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row">
        <button onClick={onBack} className="min-h-12 rounded-xl border border-gray-200 px-5 py-2.5 text-body font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300">
          Retour
        </button>
        <button
          onClick={onNext}
          disabled={!valid}
          className="min-h-12 flex-1 rounded-xl bg-brand-500 py-2.5 text-body font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
        >
          Continuer
        </button>
      </div>
    </div>
  );
}

function StepPlan({
  selected,
  onChange,
  onNext,
  onBack,
  loading,
  error,
}: {
  selected: Plan;
  onChange: (p: Plan) => void;
  onNext: () => void;
  onBack: () => void;
  loading: boolean;
  error: string;
}) {
  return (
    <div>
      <h2 className="mb-1 text-section font-bold text-gray-800 dark:text-white">
        Choisissez votre formule
      </h2>
      <p className="mb-6 text-body text-gray-500">Prix par exercice comptable.</p>
      <div className="space-y-3">
        {PACK_OPTIONS.map((opt) => (
          <button
            key={opt.plan}
            type="button"
            onClick={() => onChange(opt.plan)}
            className={`w-full rounded-xl border-2 px-4 py-4 text-left transition-all ${
              selected === opt.plan
                ? "border-brand-500 bg-brand-50 dark:border-brand-400 dark:bg-brand-500/10"
                : "border-gray-200 bg-white hover:border-brand-300 dark:border-gray-700 dark:bg-white/[0.03]"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-bold text-gray-800 dark:text-white">
                    {PLANS[opt.plan].name}
                  </p>
                  {opt.highlight && (
                    <span className="rounded-full bg-brand-500 px-2 py-0.5 text-caption font-semibold text-white">
                      Populaire
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-body font-semibold text-brand-500">{formatAmount(opt.price, "USD")} par exercice</p>
                <ul className="mt-2 space-y-0.5">
                  {opt.features.map((f) => (
                    <li key={f} className="flex items-center gap-1.5 text-body text-gray-500">
                      <CheckLineIcon className="h-3.5 w-3.5 shrink-0 text-success-500" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
              {selected === opt.plan && (
                <CheckLineIcon className="mt-1 h-5 w-5 shrink-0 text-brand-500" />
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
      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row">
        <button onClick={onBack} disabled={loading} className="min-h-12 rounded-xl border border-gray-200 px-5 py-2.5 text-body font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 disabled:opacity-50">
          Retour
        </button>
        <button
          onClick={onNext}
          disabled={loading}
          className="min-h-12 flex-1 rounded-xl bg-brand-500 py-2.5 text-body font-semibold text-white hover:bg-brand-600 disabled:opacity-60"
        >
          {loading ? "Calcul du prix…" : "Continuer"}
        </button>
      </div>
    </div>
  );
}

function StepPayment({
  price,
  phone,
  onChange,
  onNext,
  onBack,
}: {
  price: SubscriptionPrice;
  phone: string;
  onChange: (v: string) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const [touched, setTouched] = useState(false);
  const free = price.amount <= 0;
  const error = free ? null : phoneError(phone);

  return (
    <div>
      <h2 className="mb-1 text-section font-bold text-gray-800 dark:text-white">
        Paiement
      </h2>
      <p className="mb-6 text-body text-gray-500">
        {free
          ? "Votre réduction couvre tout l'exercice : aucun paiement n'est demandé."
          : "Le paiement se fait par Mobile Money. Vous validerez le message reçu sur ce numéro."}
      </p>
      <div className="mb-5 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-white/[0.03]">
        <div className="flex items-center justify-between text-body">
          <span className="text-gray-500">Montant à payer</span>
          <span className="text-value font-bold text-gray-800 dark:text-white">{formatPrice(price)}</span>
        </div>
        {price.label && (
          <p className="mt-1 text-body text-success-600 dark:text-success-500">
            {price.label} (prix normal {formatPrice(price, price.baseAmount)})
          </p>
        )}
      </div>
      {!free && (
        <div>
          <Label htmlFor="onboarding-phone">Numéro Mobile Money</Label>
          <Input
            id="onboarding-phone"
            type="tel"
            value={phone}
            onChange={(e) => onChange(e.target.value)}
            placeholder="+243 81 234 5678"
            error={touched && Boolean(error)}
            hint={touched && error ? error : "M-Pesa, Orange Money ou Airtel Money."}
          />
        </div>
      )}
      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row">
        <button onClick={onBack} className="min-h-12 rounded-xl border border-gray-200 px-5 py-2.5 text-body font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300">
          Retour
        </button>
        <button
          onClick={() => {
            setTouched(true);
            if (!error) onNext();
          }}
          className="min-h-12 flex-1 rounded-xl bg-brand-500 py-2.5 text-body font-semibold text-white hover:bg-brand-600"
        >
          Continuer
        </button>
      </div>
    </div>
  );
}

function StepConfirm({
  data,
  price,
  onConfirm,
  onBack,
  loading,
  error,
}: {
  data: WizardData;
  price: SubscriptionPrice;
  onConfirm: () => void;
  onBack: () => void;
  loading: boolean;
  error: string;
}) {
  return (
    <div>
      <h2 className="mb-1 text-section font-bold text-gray-800 dark:text-white">
        Récapitulatif
      </h2>
      <p className="mb-6 text-body text-gray-500">Vérifiez vos informations avant de continuer.</p>
      <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-white/[0.03]">
        <Row label="Type d'activité" value={ACTIVITY_OPTIONS.find((o) => o.value === data.activityType)?.label ?? ""} />
        <Row label="Exercice" value={`${formatDate(data.debut)} au ${formatDate(data.fin)}`} />
        <Row label="Formule" value={PLANS[data.plan].name} />
        <Row label="Montant" value={formatPrice(price)} />
        {price.amount > 0 && <Row label="Mobile Money" value={data.phone.trim()} />}
      </div>
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-error-50 px-3 py-2 text-body text-error-600 dark:bg-error-500/10 dark:text-error-400">
          {error}
        </p>
      )}
      <p className="mt-4 text-body text-gray-500">
        {price.amount > 0
          ? "En confirmant, un message de paiement FlexPay est envoyé sur votre téléphone. L'exercice s'active dès la validation."
          : "En confirmant, votre exercice est activé immédiatement."}
      </p>
      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row">
        <button onClick={onBack} disabled={loading} className="min-h-12 rounded-xl border border-gray-200 px-5 py-2.5 text-body font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 disabled:opacity-50">
          Retour
        </button>
        <button
          onClick={onConfirm}
          disabled={loading}
          className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-brand-500 py-2.5 text-body font-semibold text-white hover:bg-brand-600 disabled:opacity-60"
        >
          {loading ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
          ) : (
            <>
              <BoltIcon className="h-4 w-4" />
              Créer mon espace
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-body">
      <span className="text-gray-500">{label}</span>
      <span className="font-medium text-gray-800 dark:text-white">{value}</span>
    </div>
  );
}

export default function OnboardingClient({
  initialPlan,
  defaultPhone,
  hasPendingAnnee,
}: {
  initialPlan: Plan;
  defaultPhone: string;
  hasPendingAnnee: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [data, setData] = useState<WizardData>({
    activityType: "",
    debut: `${new Date().getFullYear()}-01-01`,
    fin: `${new Date().getFullYear()}-12-31`,
    plan: initialPlan,
    phone: defaultPhone,
  });
  const [price, setPrice] = useState<SubscriptionPrice | null>(null);
  const [planError, setPlanError] = useState("");
  const [error, setError] = useState("");
  const [isPricing, startPricing] = useTransition();
  const [isPending, startTransition] = useTransition();

  const next = () => setStep((s) => Math.min(s + 1, TOTAL_STEPS));
  const back = () => setStep((s) => Math.max(s - 1, 1));

  /* Prix réel (code promo d'inscription, parrainage) calculé par le serveur. */
  const choosePlan = () => {
    setPlanError("");
    startPricing(async () => {
      const res = await previewSubscriptionPrice({ plan: data.plan, currency: "USD" });
      if (res.success) {
        setPrice(res.data);
        next();
      } else {
        setPlanError(res.message);
      }
    });
  };

  const handleConfirm = () => {
    setError("");
    startTransition(async () => {
      const res = await createAnnee({
        plan: data.plan,
        debut: data.debut,
        fin: data.fin,
        phone: data.phone.trim(),
        currency: "USD",
      });
      if (res.success) {
        /* Paiement en attente : la page Exercices suit la confirmation. */
        const offered = !res.data.paymentInitiated && res.message.includes("offert");
        router.push(offered ? "/dashboard" : "/annees");
      } else if (res.errors?.promoCode) {
        /* Quota atteint entre-temps : le prix est recalculé sans ce code. */
        setPlanError(`${res.errors.promoCode} Continuez pour voir le nouveau prix.`);
        setStep(4);
      } else if (res.errors?.phone) {
        setError(res.errors.phone);
        setStep(5);
      } else {
        setError(res.message);
      }
    });
  };

  return (
    <div className="flex justify-center sm:min-h-[calc(100vh-140px)] sm:items-center sm:py-6">
      <div className="w-full max-w-xl rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-8">
        <Stepper step={step} onJump={setStep} disabled={isPending || isPricing} />

        {step === 1 && hasPendingAnnee && (
          <div className="mb-6">
            <Alert
              variant="warning"
              title="Un exercice attend son paiement"
              message="Finalisez ou relancez le paiement depuis la page Exercices plutôt que d'en créer un nouveau."
              showLink
              linkHref="/annees"
              linkText="Aller aux exercices"
            />
          </div>
        )}
        {step === 1 && <StepWelcome onNext={next} />}
        {step === 2 && (
          <StepActivity
            value={data.activityType}
            onChange={(v) => setData((d) => ({ ...d, activityType: v }))}
            onNext={next}
            onBack={back}
          />
        )}
        {step === 3 && (
          <StepExercise
            debut={data.debut}
            fin={data.fin}
            onChange={(field, val) => setData((d) => ({ ...d, [field]: val }))}
            onNext={next}
            onBack={back}
          />
        )}
        {step === 4 && (
          <StepPlan
            selected={data.plan}
            onChange={(p) => setData((d) => ({ ...d, plan: p }))}
            onNext={choosePlan}
            onBack={back}
            loading={isPricing}
            error={planError}
          />
        )}
        {step === 5 && price && (
          <StepPayment
            price={price}
            phone={data.phone}
            onChange={(v) => setData((d) => ({ ...d, phone: v }))}
            onNext={() => {
              setError("");
              next();
            }}
            onBack={back}
          />
        )}
        {step === 5 && error && (
          <p role="alert" className="mt-3 rounded-lg bg-error-50 px-3 py-2 text-body text-error-600 dark:bg-error-500/10 dark:text-error-400">
            {error}
          </p>
        )}
        {step === 6 && price && (
          <StepConfirm
            data={data}
            price={price}
            onConfirm={handleConfirm}
            onBack={back}
            loading={isPending}
            error={error}
          />
        )}
      </div>
    </div>
  );
}
