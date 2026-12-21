"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import MoneyFigure from "@/components/console/MoneyFigure";
import RadialStat from "@/components/console/RadialStat";
import StatCard from "@/components/console/StatCard";
import { Empty, PageHeader, Panel, StatusPill, cx, list, pillButton, rise } from "@/components/console/ui";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { Drawer } from "@/components/ui/drawer";
import { AlertIcon, BoxCubeIcon, CalenderIcon, CheckCircleIcon, DollarLineIcon, ListIcon, LockIcon, PieChartIcon, TimeIcon } from "@/icons";
import { useCurrency } from "@/context/CurrencyContext";
import { formCurrency } from "@/lib/utils/money";
import type { ExerciseSummary } from "@/lib/bilan/summary";
import { completeAnnee, createAnnee } from "@/actions/annees.actions";
import FlowChart from "../journal/FlowChart";

/* ── Types ─────────────────────────────────────────────────── */

interface Annee {
  id: string;
  slug: string;
  debut: string;
  fin: string;
  status: string;
  /** Jours restants avant la date de fin (négatif si dépassée), calculé côté serveur. */
  daysLeft: number;
}

export interface ClotureStats {
  commandesEnAttente: number;
  depensesNonValidees: number;
  creancesEnCours: number;
  dettesEnCours: number;
  creancesParDevise: Array<{ amount: number; currency: string }>;
  dettesParDevise: Array<{ amount: number; currency: string }>;
}

const DATE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });

const STEPS = [
  { title: "Vérifier le stock", hint: "Comptez vos marchandises et comparez avec l'application." },
  { title: "Clôturer l'exercice", hint: "Tout doit être réglé avant de fermer l'année." },
  { title: "Ouvrir le nouvel exercice", hint: "Choisissez les dates de la nouvelle année." },
];

function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString("fr-FR")} ${n > 1 ? many : one}`;
}

function exerciseName(debut: string, fin: string) {
  const a = new Date(debut).getFullYear();
  const b = new Date(fin).getFullYear();
  return a === b ? `Exercice ${a}` : `Exercice ${a}-${b}`;
}

/* ── Page ──────────────────────────────────────────────────── */

export default function ClotureClient({ annee, stats, summary }: { annee: Annee | null; stats: ClotureStats | null; summary: ExerciseSummary | null }) {
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardKey, setWizardKey] = useState(0);
  const [closedHere, setClosedHere] = useState(false);

  const crumbs = [{ label: "Tableau de bord", href: "/dashboard" }, { label: "Bilan" }, { label: "Clôture", href: "/comptabilite/cloture" }, ...(annee ? [{ label: exerciseName(annee.debut, annee.fin) }] : [])];

  if (!annee) {
    return (
      <div className="flex flex-col gap-5 sm:gap-6">
        <PageHeader crumbs={crumbs} title="Clôture" subtitle="Le bilan de fin d'exercice, puis la fermeture de l'année." />
        <Panel index={1}>
          <Empty icon={<CalenderIcon />} title="Aucun exercice à clôturer" hint="Créez un exercice pour pouvoir le clôturer à la fin de l'année." action={<Link href="/annees" className={cx(pillButton.primary, "pl-5")}>Créer un exercice</Link>} />
        </Panel>
      </div>
    );
  }

  const name = exerciseName(annee.debut, annee.fin);
  const active = annee.status === "ACTIVE";
  const completed = annee.status === "COMPLETED";

  // Postes à régler : chiffres de getClosureData (action existante), sans recalcul.
  const postes = [
    { key: "ventes", label: "Ventes en attente", count: stats?.commandesEnAttente ?? 0, help: "Confirmez-les ou annulez-les depuis le tableau de bord.", href: "/dashboard", icon: <TimeIcon /> },
    { key: "depenses", label: "Dépenses en attente", count: stats?.depensesNonValidees ?? 0, help: "Approuvez-les ou rejetez-les depuis les notifications (cloche de la barre haute).", icon: <ListIcon /> },
    { key: "creances", label: "Créances en cours", count: stats?.creancesEnCours ?? 0, lines: stats?.creancesParDevise, help: "Argent que des clients vous doivent encore.", href: `/creances/${annee.slug}`, icon: <DollarLineIcon /> },
    { key: "dettes", label: "Dettes en cours", count: stats?.dettesEnCours ?? 0, lines: stats?.dettesParDevise, help: "Argent que vous devez encore à vos fournisseurs.", href: `/dettes/${annee.slug}`, icon: <AlertIcon /> },
  ];
  const remaining = postes.filter((p) => p.count > 0).length;
  const readyPercent = stats ? ((postes.length - remaining) / postes.length) * 100 : 0;

  const daysLeft = annee.daysLeft;
  const state = completed
    ? { label: "Clôturé", note: "Cet exercice est fermé : il ne peut plus être modifié." }
    : active
      ? { label: "Ouvert", note: daysLeft >= 0 ? `Se termine dans ${plural(daysLeft, "jour", "jours")}.` : `Date de fin dépassée de ${plural(-daysLeft, "jour", "jours")}.` }
      : { label: "Pas encore actif", note: "Seul un exercice actif peut être clôturé." };

  const chartSeries = summary?.monthly.filter((s) => s.revenue.some((v) => v > 0) || s.charges.some((v) => v > 0)) ?? [];

  const openWizard = () => {
    setWizardKey((k) => k + 1);
    setWizardOpen(true);
  };

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        crumbs={crumbs}
        title="Clôture"
        subtitle={`Le bilan de fin d'exercice. Réglez les postes en attente, puis fermez l'année et ouvrez la suivante.`}
        actions={
          active || closedHere ? (
            <button type="button" onClick={openWizard} className={pillButton.primary}>
              <span className={pillButton.primaryIcon}>
                <LockIcon aria-hidden="true" />
              </span>
              {closedHere ? "Ouvrir le nouvel exercice" : "Clôturer l'exercice"}
            </button>
          ) : completed ? (
            <Link href="/annees" className={cx(pillButton.primary, "pl-5")}>
              Voir les exercices
            </Link>
          ) : undefined
        }
      />

      {/* 1. Chiffres clés (règles de src/lib/business/rules.ts) */}
      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard index={1} icon={<DollarLineIcon />} iconColor="success" label="Recettes" value={<MoneyFigure lines={summary.revenue} />} hint={plural(summary.revenueCount, "vente confirmée, payée ou livrée", "ventes confirmées, payées ou livrées")} />
          <StatCard index={2} icon={<ListIcon />} iconColor="warning" label="Charges" value={<MoneyFigure lines={summary.charges} />} hint={plural(summary.chargeCount, "dépense approuvée", "dépenses approuvées")} />
          <StatCard index={3} icon={<DollarLineIcon />} label="Créances à recevoir" value={<MoneyFigure lines={stats?.creancesParDevise ?? []} emptyLabel="Aucune" />} hint={stats ? plural(stats.creancesEnCours, "créance en cours", "créances en cours") : undefined} href={`/creances/${annee.slug}`} />
          <StatCard index={4} icon={<AlertIcon />} iconColor="error" label="Dettes à payer" value={<MoneyFigure lines={stats?.dettesParDevise ?? []} emptyLabel="Aucune" />} hint={stats ? plural(stats.dettesEnCours, "dette en cours", "dettes en cours") : undefined} href={`/dettes/${annee.slug}`} />
        </div>
      )}

      {/* 2. Carte héros + graphique */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <section style={rise(5)} className="platform-rise relative overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-800 p-6 text-white shadow-[0_24px_50px_-24px_rgba(18,74,153,0.7)] lg:col-span-4">
          <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-white/[0.06]" />
          <div className="relative flex h-full flex-col">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-white/75">{name}</p>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs ring-1 ring-white/25">
                <span className={cx("h-1.5 w-1.5 rounded-full", completed ? "bg-white" : active ? "bg-success-400" : "bg-warning-400")} />
                {state.label}
              </span>
            </div>
            <h2 className="mt-1 text-[17px] font-normal">Résultat de l&apos;exercice</h2>
            <div className="num mt-5 text-[40px] font-light leading-none">
              {summary ? <MoneyFigure lines={summary.result} emptyLabel="Aucun mouvement" secondaryClassName="text-xl" /> : "—"}
            </div>
            <p className="mt-3 text-sm text-white/75">Recettes moins charges, une ligne par devise.</p>
            <dl className="mt-auto grid grid-cols-2 gap-3 pt-6">
              <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
                <dt className="text-xs text-white/70">Période</dt>
                <dd className="mt-1 text-sm">{DATE.format(new Date(annee.debut))}</dd>
                <dd className="text-sm">au {DATE.format(new Date(annee.fin))}</dd>
              </div>
              <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
                <dt className="text-xs text-white/70">État</dt>
                <dd className="mt-1 text-sm">{state.note}</dd>
              </div>
            </dl>
          </div>
        </section>

        <Panel index={6} className="lg:col-span-8">
          {summary && chartSeries.length > 0 ? (
            <FlowChart
              months={summary.months}
              series={chartSeries}
              height={300}
              title={
                <>
                  <h2 className="text-[17px] font-normal text-gray-900 dark:text-white">Recettes et charges par mois</h2>
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{name} · une devise à la fois</p>
                </>
              }
            />
          ) : (
            <>
              <h2 className="mb-4 text-[17px] font-normal text-gray-900 dark:text-white">Recettes et charges par mois</h2>
              <Empty icon={<PieChartIcon />} title="Rien à tracer pour cet exercice" hint="Le graphique se remplit avec les ventes confirmées, payées ou livrées et les dépenses approuvées." />
            </>
          )}
        </Panel>
      </div>

      {/* 3. Postes à régler (détail) + jauge */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <Panel index={7} className="lg:col-span-8" title="Postes à régler avant la clôture" subtitle={stats ? (remaining === 0 ? "Tout est réglé." : `${plural(remaining, "poste reste", "postes restent")} à traiter.`) : undefined}>
          {!stats ? (
            <Empty icon={<AlertIcon />} title="Les postes n'ont pas pu être chargés" hint="Réessayez dans un instant en rechargeant la page." />
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {postes.map((p) => {
                const open = p.count > 0;
                return (
                  <li key={p.key} className={list.card}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full [&_svg]:h-4 [&_svg]:w-4", open ? "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400" : "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400")}>
                          {open ? p.icon : <CheckCircleIcon />}
                        </span>
                        {open && p.href ? (
                          <Link href={p.href} className={cx(list.title, list.stretched)}>
                            {p.label}
                          </Link>
                        ) : (
                          <p className={list.title}>{p.label}</p>
                        )}
                      </div>
                      <StatusPill tone={open ? "warning" : "success"}>{open ? "À régler" : "Réglé"}</StatusPill>
                    </div>
                    <p className={cx(list.amount, "mt-4")}>{p.count.toLocaleString("fr-FR")}</p>
                    {open && p.lines && p.lines.length > 0 && (
                      <div className="num mt-1 text-sm text-gray-700 dark:text-gray-200">
                        <MoneyFigure lines={p.lines} secondaryClassName="text-xs" />
                      </div>
                    )}
                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">{p.help}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel index={8} className="lg:col-span-4" title="Prêt à clôturer" subtitle="Part des postes réglés">
          {!stats ? (
            <Empty icon={<BoxCubeIcon />} title="Indisponible" hint="La jauge apparaît quand les postes sont chargés." />
          ) : (
            <div className="flex flex-col items-center">
              <RadialStat gauge percent={readyPercent} label={remaining === 0 ? "Tout est réglé" : `${remaining} à régler`} color={remaining === 0 ? "#12B76A" : "#124A99"} size={260} />
              <p className="-mt-2 max-w-xs text-center text-sm text-gray-500 dark:text-gray-400">
                {completed
                  ? "L'exercice est déjà clôturé."
                  : remaining === 0
                    ? "Vous pouvez lancer la clôture après avoir vérifié votre stock."
                    : "Réglez chaque poste, puis revenez lancer la clôture."}
              </p>
            </div>
          )}
        </Panel>
      </div>

      {(active || closedHere) && (
        <CloseWizard
          key={wizardKey}
          open={wizardOpen}
          onClose={() => setWizardOpen(false)}
          annee={annee}
          name={name}
          postes={postes}
          startAt={closedHere ? 2 : 0}
          onClosed={() => setClosedHere(true)}
        />
      )}
    </div>
  );
}

/* ── Assistant de clôture (Drawer, 3 étapes) ───────────────── */

function CloseWizard({
  open,
  onClose,
  annee,
  name,
  postes,
  startAt,
  onClosed,
}: {
  open: boolean;
  onClose: () => void;
  annee: Annee;
  name: string;
  postes: Array<{ key: string; label: string; count: number }>;
  startAt: number;
  onClosed: () => void;
}) {
  const router = useRouter();
  const { preference } = useCurrency();
  const [step, setStep] = useState(startAt);
  const [inventaire, setInventaire] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [nouvel, setNouvel] = useState({ debut: "", fin: "", phone: "", currency: formCurrency(preference) as "USD" | "CDF" });

  const blockers = postes.filter((p) => p.count > 0);
  const canClose = inventaire && blockers.length === 0;

  const handleClose = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await completeAnnee(annee.id);
      if (result.success) {
        onClosed();
        setStep(2);
        router.refresh();
      } else {
        setError(result.message);
      }
    } catch {
      setError("Une erreur inattendue s'est produite.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!nouvel.debut || !nouvel.fin) return setError("Indiquez la date de début et la date de fin.");
    if (nouvel.fin <= nouvel.debut) return setError("La date de fin doit être après la date de début.");
    if (!nouvel.phone.trim()) return setError("Indiquez le numéro de téléphone pour le paiement.");
    setLoading(true);
    setError("");
    try {
      const result = await createAnnee(nouvel);
      if (result.success) {
        router.refresh();
        router.push("/annees");
      } else {
        setError(result.message);
      }
    } catch {
      setError("Une erreur inattendue s'est produite.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Drawer isOpen={open} onClose={onClose} loading={loading} title={step === 2 ? "Ouvrir le nouvel exercice" : `Clôturer l'${name.charAt(0).toLowerCase()}${name.slice(1)}`} description={`Étape ${step + 1} sur ${STEPS.length} : ${STEPS[step].title}`}>
      <div className="flex flex-col gap-5">
        <div>
          <p className="text-sm text-gray-500 dark:text-gray-400">{STEPS[step].hint}</p>
          <div className="mt-3 flex gap-2" aria-hidden="true">
            {STEPS.map((s, i) => (
              <span key={s.title} className={cx("h-1.5 flex-1 rounded-full", i < step ? "bg-success-500" : i === step ? "bg-brand-500" : "bg-gray-200 dark:bg-white/10")} />
            ))}
          </div>
        </div>

        {step === 0 && (
          <>
            <p className="rounded-2xl bg-gray-50 p-4 text-sm text-gray-600 dark:bg-white/[0.04] dark:text-gray-300">
              Le détail du stock se trouve dans la page{" "}
              <Link href="/stocks" className="text-brand-600 underline dark:text-brand-300">
                Stocks
              </Link>
              . Comparez-le avec ce que vous avez compté en boutique.
            </p>
            <label htmlFor="inventaire-check" className="flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl p-1 text-sm text-gray-700 dark:text-gray-200">
              <input id="inventaire-check" type="checkbox" checked={inventaire} onChange={(e) => setInventaire(e.target.checked)} className="mt-0.5 h-5 w-5 rounded border-gray-300 accent-brand-500" />
              J&apos;ai compté mon stock en boutique et il correspond à l&apos;application.
            </label>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={onClose} className={cx(pillButton.ghost, "justify-center")}>
                Annuler
              </button>
              <button type="button" disabled={!inventaire} onClick={() => setStep(1)} className={cx(pillButton.primary, "justify-center px-5")}>
                Continuer
              </button>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            {blockers.length > 0 ? (
              <div className="rounded-2xl bg-warning-50 p-4 text-sm text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">
                <p className="font-medium">Il reste des postes à régler :</p>
                <ul className="mt-2 list-disc pl-5">
                  {blockers.map((b) => (
                    <li key={b.key}>
                      {b.label} : {b.count.toLocaleString("fr-FR")}
                    </li>
                  ))}
                </ul>
                <p className="mt-2">Traitez-les, puis revenez clôturer l&apos;exercice.</p>
              </div>
            ) : (
              <div className="flex items-start gap-4 rounded-2xl bg-error-50 p-4 dark:bg-error-500/10">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-error-500 dark:bg-white/10 [&_svg]:h-5 [&_svg]:w-5">
                  <LockIcon />
                </span>
                <p className="text-sm leading-relaxed text-error-700 dark:text-error-300">
                  Vous allez clôturer l&apos;{name.charAt(0).toLowerCase()}
                  {name.slice(1)}. Cette action est définitive : vous ne pourrez plus le modifier ni le rouvrir.
                </p>
              </div>
            )}
            {error && (
              <p role="alert" className="text-sm text-error-600 dark:text-error-400">
                {error}
              </p>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setStep(0)} disabled={loading} className={cx(pillButton.ghost, "justify-center")}>
                Retour
              </button>
              <button
                type="button"
                disabled={!canClose || loading}
                onClick={handleClose}
                className="inline-flex h-11 items-center justify-center rounded-full bg-error-500 px-5 text-sm font-medium text-white transition hover:bg-error-600 disabled:opacity-50"
              >
                {loading ? "Clôture en cours…" : "Clôturer définitivement"}
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <p className="rounded-2xl bg-success-50 p-4 text-sm text-success-700 dark:bg-success-500/10 dark:text-success-300">L&apos;exercice est clôturé. Définissez le suivant.</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="cloture-debut">Date de début *</Label>
                <Input id="cloture-debut" type="date" required value={nouvel.debut} onChange={(e) => setNouvel({ ...nouvel, debut: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="cloture-fin">Date de fin *</Label>
                <Input id="cloture-fin" type="date" required value={nouvel.fin} onChange={(e) => setNouvel({ ...nouvel, fin: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="cloture-phone">Téléphone de paiement *</Label>
                <Input id="cloture-phone" type="tel" required autoComplete="tel" value={nouvel.phone} onChange={(e) => setNouvel({ ...nouvel, phone: e.target.value })} placeholder="+243…" />
              </div>
              <div>
                <Label htmlFor="cloture-devise">Devise de paiement *</Label>
                <select
                  id="cloture-devise"
                  value={nouvel.currency}
                  onChange={(e) => setNouvel({ ...nouvel, currency: e.target.value as "USD" | "CDF" })}
                  className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-brand-400 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                >
                  <option value="USD">USD</option>
                  <option value="CDF">CDF</option>
                </select>
              </div>
            </div>
            {error && (
              <p role="alert" className="text-sm text-error-600 dark:text-error-400">
                {error}
              </p>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={onClose} disabled={loading} className={cx(pillButton.ghost, "justify-center")}>
                Plus tard
              </button>
              <button type="button" disabled={loading} onClick={handleCreate} className={cx(pillButton.primary, "justify-center px-5")}>
                {loading ? "Création en cours…" : "Créer le nouvel exercice"}
              </button>
            </div>
          </>
        )}
      </div>
    </Drawer>
  );
}
