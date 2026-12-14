"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { MoneyTotals } from "@/components/common/ArgentSummary";
import EmptyState from "@/components/common/EmptyState";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ResourcePageShell from "@/components/common/ResourcePageShell";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";

import { useCurrency } from "@/context/CurrencyContext";
import { formCurrency } from "@/lib/utils/money";
import { completeAnnee, createAnnee } from "@/actions/annees.actions";

/* ── Types locaux ─────────────────────────────────────────── */

interface AnneeActive {
  id: string;
  slug: string;
  debut: string;
  fin: string;
  status: string;
}

interface ClotureStats {
  nbCommandesPending: number;
  nbCreancesEnCours: number;
  nbDettesEnCours: number;
  creancesParDevise?: Array<{ amount: number; currency: string }>;
  dettesParDevise?: Array<{ amount: number; currency: string }>;
  stocksValides: number;
  stockRows?: Array<{
    shopDesignation: string;
    productDesignation: string;
    qte: number;
  }>;
}

const STEPS = [
  { title: "Vérifier le stock", hint: "Comptez vos marchandises et comparez avec l'application." },
  { title: "Clôturer l'exercice", hint: "Tout doit être réglé avant de fermer l'année." },
  { title: "Ouvrir le nouvel exercice", hint: "Choisissez les dates de la nouvelle année." },
];

const btnPrimary =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-500 px-4 text-body font-medium text-white hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:opacity-40";
const btnSecondary =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-gray-300 px-4 text-body font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800";
const fieldClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-body text-gray-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/* ── Composant ────────────────────────────────────────────── */

export default function ClotureClient({
  anneeActive,
  stats,
}: {
  anneeActive: AnneeActive | null;
  stats: ClotureStats | null;
}) {
  const router = useRouter();
  const { preference } = useCurrency();
  const [step, setStep] = useState(0);
  const [inventaireValide, setInventaireValide] = useState(false);
  const [clotureLoading, setClotureLoading] = useState(false);
  const [clotureMessage, setClotureMessage] = useState("");
  const [nouvelExercice, setNouvelExercice] = useState({
    debut: "",
    fin: "",
    phone: "",
    currency: formCurrency(preference) as "USD" | "CDF",
  });
  const [exerciceLoading, setExerciceLoading] = useState(false);
  const [exerciceMessage, setExerciceMessage] = useState("");

  if (!anneeActive) {
    return (
      <ResourcePageShell
        title="Clôture d'exercice"
        breadcrumbs={<PageBreadcrumb pageTitle="Clôture d'exercice" />}
        content={
          <div className="rounded-xl border border-gray-200 dark:border-gray-800">
            <EmptyState
              title="Aucun exercice à clôturer"
              description="Créez un exercice pour pouvoir le clôturer à la fin de l'année."
              action={{ label: "Créer un exercice", href: "/annees" }}
            />
          </div>
        }
      />
    );
  }

  const anneeLabel = `${new Date(anneeActive.debut).getFullYear()} – ${new Date(anneeActive.fin).getFullYear()}`;

  // Un exercice déjà clôturé (ou pas encore ouvert) ne passe pas par l'assistant,
  // sauf juste après la clôture, pour afficher l'étape du nouvel exercice.
  if (anneeActive.status !== "ACTIVE" && step !== 2) {
    return (
      <ResourcePageShell
        title="Clôture d'exercice"
        breadcrumbs={<PageBreadcrumb pageTitle="Clôture d'exercice" />}
        content={
          <div className="rounded-xl border border-gray-200 dark:border-gray-800">
            <EmptyState
              title={
                anneeActive.status === "COMPLETED"
                  ? `L'exercice ${anneeLabel} est déjà clôturé`
                  : `L'exercice ${anneeLabel} n'est pas encore actif`
              }
              description={
                anneeActive.status === "COMPLETED"
                  ? "Il ne peut plus être modifié. Choisissez un autre exercice dans l'en-tête, ou ouvrez le suivant."
                  : "Seul un exercice actif peut être clôturé. Choisissez un autre exercice dans l'en-tête."
              }
              action={{ label: "Voir les exercices", href: "/annees" }}
            />
          </div>
        }
      />
    );
  }

  const nbCommandes = stats?.nbCommandesPending ?? 0;
  const nbCreances = stats?.nbCreancesEnCours ?? 0;
  const nbDettes = stats?.nbDettesEnCours ?? 0;
  const canCloture =
    inventaireValide && nbCommandes === 0 && nbCreances === 0 && nbDettes === 0;

  const handleCloture = async () => {
    if (
      !confirm(
        `Clôturer l'exercice ${anneeLabel} ? Vous ne pourrez plus le modifier ni le rouvrir.`,
      )
    )
      return;
    setClotureLoading(true);
    setClotureMessage("");
    try {
      const result = await completeAnnee(anneeActive.id);
      if (result.success) {
        setStep(2);
        router.refresh();
      } else {
        setClotureMessage(result.message);
      }
    } catch {
      setClotureMessage("Une erreur inattendue s'est produite.");
    } finally {
      setClotureLoading(false);
    }
  };

  const handleCreateAnnee = async () => {
    if (!nouvelExercice.debut || !nouvelExercice.fin) {
      setExerciceMessage("Indiquez la date de début et la date de fin.");
      return;
    }
    if (nouvelExercice.fin <= nouvelExercice.debut) {
      setExerciceMessage("La date de fin doit être après la date de début.");
      return;
    }
    if (!nouvelExercice.phone.trim()) {
      setExerciceMessage("Indiquez le numéro de téléphone pour le paiement.");
      return;
    }
    setExerciceLoading(true);
    setExerciceMessage("");
    try {
      const result = await createAnnee(nouvelExercice);
      if (result.success) {
        router.refresh();
        router.push("/annees");
      } else {
        setExerciceMessage(result.message);
      }
    } catch {
      setExerciceMessage("Une erreur inattendue s'est produite.");
    } finally {
      setExerciceLoading(false);
    }
  };

  return (
    <ResourcePageShell
      title="Clôture d'exercice"
      breadcrumbs={<PageBreadcrumb pageTitle="Clôture d'exercice" />}
      description={`Exercice ${anneeLabel}. Trois étapes pour fermer l'année et ouvrir la suivante.`}
      content={
        <div className="max-w-2xl space-y-6">
          {/* Progression */}
          <div>
            <p className="text-body font-medium text-gray-800 dark:text-white/90">
              Étape {step + 1} sur {STEPS.length} : {STEPS[step].title}
            </p>
            <p className="mt-0.5 text-body text-gray-600 dark:text-gray-400">
              {STEPS[step].hint}
            </p>
            <div className="mt-3 flex gap-2" aria-hidden="true">
              {STEPS.map((s, i) => (
                <div
                  key={s.title}
                  className={`h-1.5 flex-1 rounded-full ${
                    i < step
                      ? "bg-success-500"
                      : i === step
                        ? "bg-brand-500"
                        : "bg-gray-200 dark:bg-gray-700"
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Étape 1 : stock */}
          {step === 0 && (
            <div className="rounded-xl border border-gray-200 p-6 dark:border-gray-800">
              {stats?.stockRows && stats.stockRows.length > 0 ? (
                <div className="mb-4 overflow-x-auto rounded-lg border border-gray-100 dark:border-gray-800">
                  <table className="w-full min-w-[420px] text-body">
                    <thead className="bg-gray-50 text-left font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                      <tr>
                        <th scope="col" className="px-3 py-2">Boutique</th>
                        <th scope="col" className="px-3 py-2">Article</th>
                        <th scope="col" className="px-3 py-2 text-right">Quantité</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {stats.stockRows.map((row, i) => (
                        <tr key={i} className="bg-white dark:bg-gray-900">
                          <td className="px-3 py-2">{row.shopDesignation}</td>
                          <td className="px-3 py-2 font-medium text-gray-900 dark:text-white">
                            {row.productDesignation}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {row.qte.toLocaleString("fr-FR")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mb-4 text-body text-gray-600 dark:text-gray-400">
                  Le détail du stock n&apos;est pas affiché ici. Consultez la page{" "}
                  <Link href="/stocks" className="font-medium text-brand-500 underline">
                    Stocks
                  </Link>{" "}
                  pour comparer avec ce que vous avez compté en boutique.
                </p>
              )}
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  id="inventaire-check"
                  checked={inventaireValide}
                  onChange={(e) => setInventaireValide(e.target.checked)}
                  className="mt-0.5 h-5 w-5 rounded border-gray-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
                />
                <label
                  htmlFor="inventaire-check"
                  className="text-body text-gray-700 dark:text-gray-300"
                >
                  J&apos;ai compté mon stock en boutique et il correspond à l&apos;application.
                </label>
              </div>
              <button
                type="button"
                disabled={!inventaireValide}
                onClick={() => setStep(1)}
                className={`${btnPrimary} mt-4 w-full`}
              >
                Continuer
              </button>
            </div>
          )}

          {/* Étape 2 : clôture */}
          {step === 1 && (
            <div className="rounded-xl border border-gray-200 p-6 dark:border-gray-800">
              <p className="mb-3 text-body text-gray-700 dark:text-gray-300">
                À régler avant de clôturer :
              </p>
              <div className="mb-4 space-y-3">
                <StatLine
                  label="Commandes en attente"
                  value={nbCommandes}
                  help="Validez-les ou annulez-les depuis le tableau de bord."
                  href="/dashboard"
                />
                <StatLine
                  label="Créances en cours"
                  value={nbCreances}
                  lines={stats?.creancesParDevise}
                  help="Argent que des clients vous doivent encore."
                  href={`/creances/${anneeActive.slug}`}
                />
                <StatLine
                  label="Dettes en cours"
                  value={nbDettes}
                  lines={stats?.dettesParDevise}
                  help="Argent que vous devez encore à vos fournisseurs."
                  href={`/dettes/${anneeActive.slug}`}
                />
              </div>
              {!canCloture && (
                <p className="mb-4 rounded-lg bg-warning-50 px-4 py-3 text-body text-warning-700 dark:bg-warning-500/10 dark:text-warning-400">
                  Il reste des éléments à régler. Traitez-les, puis revenez clôturer l&apos;exercice.
                </p>
              )}
              {clotureMessage && (
                <p role="alert" className="mb-4 text-body text-error-600 dark:text-error-400">
                  {clotureMessage}
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setStep(0)}
                  className={`${btnSecondary} flex-1`}
                >
                  Retour
                </button>
                <button
                  type="button"
                  disabled={!canCloture || clotureLoading}
                  onClick={handleCloture}
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-error-500 px-4 text-body font-medium text-white hover:bg-error-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error-500 disabled:opacity-40"
                >
                  {clotureLoading ? "Clôture en cours…" : "Clôturer l'exercice"}
                </button>
              </div>
            </div>
          )}

          {/* Étape 3 : nouvel exercice */}
          {step === 2 && (
            <div className="rounded-xl border border-gray-200 p-6 dark:border-gray-800">
              <p className="mb-4 text-body text-gray-700 dark:text-gray-300">
                L&apos;exercice {anneeLabel} est clôturé. Définissez le suivant.
              </p>
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="cloture-debut">Date de début *</Label>
                    <Input
                      id="cloture-debut"
                      type="date"
                      required
                      value={nouvelExercice.debut}
                      onChange={(e) =>
                        setNouvelExercice({ ...nouvelExercice, debut: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor="cloture-fin">Date de fin *</Label>
                    <Input
                      id="cloture-fin"
                      type="date"
                      required
                      value={nouvelExercice.fin}
                      onChange={(e) =>
                        setNouvelExercice({ ...nouvelExercice, fin: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="cloture-phone">Téléphone de paiement *</Label>
                    <Input
                      id="cloture-phone"
                      type="tel"
                      required
                      autoComplete="tel"
                      value={nouvelExercice.phone}
                      onChange={(e) =>
                        setNouvelExercice({ ...nouvelExercice, phone: e.target.value })
                      }
                      placeholder="+243…"
                    />
                  </div>
                  <div>
                    <Label htmlFor="cloture-devise">Devise de paiement *</Label>
                    <select
                      id="cloture-devise"
                      value={nouvelExercice.currency}
                      onChange={(e) =>
                        setNouvelExercice({
                          ...nouvelExercice,
                          currency: e.target.value as "USD" | "CDF",
                        })
                      }
                      className={fieldClass}
                    >
                      <option value="USD">USD</option>
                      <option value="CDF">CDF</option>
                    </select>
                  </div>
                </div>
                {exerciceMessage && (
                  <p role="alert" className="text-body text-error-600 dark:text-error-400">
                    {exerciceMessage}
                  </p>
                )}
                <button
                  type="button"
                  disabled={exerciceLoading}
                  onClick={handleCreateAnnee}
                  className={`${btnPrimary} w-full`}
                >
                  {exerciceLoading ? "Création en cours…" : "Créer le nouvel exercice"}
                </button>
              </div>
            </div>
          )}
        </div>
      }
    />
  );
}

function StatLine({
  label,
  value,
  help,
  href,
  lines,
}: {
  lines?: Array<{ amount: number; currency: string }>;
  label: string;
  value: number;
  help: string;
  href: string;
}) {
  const pending = value > 0;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-100 px-4 py-3 dark:border-gray-800">
      <div className="min-w-0">
        <p className="text-body font-medium text-gray-800 dark:text-white/90">{label}</p>
        <p className="text-body text-gray-600 dark:text-gray-400">{help}</p>
        {lines && pending && (
          <MoneyTotals lines={lines} className="text-body font-medium tabular-nums text-gray-800 dark:text-white/90" />
        )}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span
          className={`text-value font-semibold tabular-nums ${
            pending
              ? "text-error-600 dark:text-error-400"
              : "text-success-600 dark:text-success-400"
          }`}
        >
          {value}
        </span>
        {pending && (
          <Link
            href={href}
            className="inline-flex min-h-11 items-center rounded-lg px-3 text-body font-medium text-brand-500 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:hover:bg-gray-800"
          >
            Voir
          </Link>
        )}
      </div>
    </div>
  );
}
