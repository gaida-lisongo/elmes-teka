"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import ArgentSummary, { MoneyTotal } from "@/components/common/ArgentSummary";
import ArgentTabs from "@/components/common/ArgentTabs";
import EmptyState from "@/components/common/EmptyState";
import Money from "@/components/common/Money";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ResourcePageShell from "@/components/common/ResourcePageShell";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Badge from "@/components/ui/badge/Badge";
import { Drawer } from "@/components/ui/drawer";
import { useCurrency } from "@/context/CurrencyContext";
import { CheckLineIcon, PlusIcon } from "@/icons";
import { isCurrency, type Currency } from "@/lib/utils/money";

import { createDette, marquerRemboursee } from "@/actions/dettes.actions";

/* ── Types locaux ─────────────────────────────────────────── */

type DetteStatus = "EN_COURS" | "REMBOURSEE" | "LITIGIEUSE";

interface IDetteSerialized {
  _id: string;
  shopId: string;
  anneeId: string;
  fournisseurNom: string;
  fournisseurTel?: string;
  designation: string;
  montant: number;
  currency: string;
  dateEcheance: string;
  dateCreation: string;
  status: DetteStatus;
  reference: string;
  description?: string;
  createdAt: string;
}

interface DettesData {
  items: IDetteSerialized[];
  anneeLabel?: string;
  storeDesignation?: string;
}

const STATUS_LABEL: Record<DetteStatus, string> = {
  EN_COURS: "En cours",
  REMBOURSEE: "Remboursée",
  LITIGIEUSE: "Litigieuse",
};
const STATUS_COLOR: Record<DetteStatus, "warning" | "success" | "error"> = {
  EN_COURS: "warning",
  REMBOURSEE: "success",
  LITIGIEUSE: "error",
};

const STEPS = [
  { title: "Fournisseur", hint: "À qui devez-vous de l'argent, et pour quoi ?" },
  { title: "Montant et échéance", hint: "Combien, et pour quand ?" },
];

const btnPrimary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 text-body font-medium text-white hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:opacity-50";
const btnSecondary =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-gray-300 px-4 text-body font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800";
const fieldClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-body text-gray-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/* ── Composant ────────────────────────────────────────────── */

export default function DettesClient({
  shopId,
  anneeId,
  slug,
  rate,
  initialData,
  role,
}: {
  shopId: string;
  anneeId: string;
  slug: string;
  rate: number;
  initialData: DettesData | null;
  role: "TENANT" | "SALER";
}) {
  const router = useRouter();
  const { currency: preferred } = useCurrency();
  const makeForm = () => ({
    fournisseurNom: "",
    fournisseurTel: "",
    designation: "",
    montant: "",
    currency: preferred as Currency,
    dateEcheance: "",
    description: "",
  });

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(makeForm);
  const [message, setMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [now] = useState(() => Date.now());
  const [statusFilter, setStatusFilter] = useState<"" | DetteStatus>("");

  const items: IDetteSerialized[] = initialData?.items ?? [];

  const enCours = items.filter((i) => i.status === "EN_COURS");
  const remboursees = items.filter((i) => i.status === "REMBOURSEE");
  const litigieuses = items.filter((i) => i.status === "LITIGIEUSE");
  const toLines = (list: IDetteSerialized[]) =>
    list.map((i) => ({ amount: i.montant, currency: i.currency }));

  const visible = items.filter((i) => !statusFilter || i.status === statusFilter);

  const openForm = () => {
    setForm(makeForm());
    setMessage("");
    setStep(0);
    setOpen(true);
  };

  const nextStep = () => {
    if (!form.fournisseurNom.trim()) {
      setMessage("Indiquez le nom du fournisseur.");
      return;
    }
    if (!form.designation.trim()) {
      setMessage("Indiquez ce que cette dette a servi à acheter.");
      return;
    }
    setMessage("");
    setStep(1);
  };

  const submit = async () => {
    const montant = Number(form.montant.replace(",", "."));
    if (!Number.isFinite(montant) || montant <= 0) {
      setMessage("Le montant doit être supérieur à 0.");
      return;
    }
    if (!form.dateEcheance) {
      setMessage("Indiquez la date à laquelle vous devez payer.");
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const result = await createDette({ ...form, montant, shopId, anneeId });
      if (result.success) {
        setOpen(false);
        router.refresh();
      } else {
        setMessage(result.message);
      }
    } catch {
      setMessage("Une erreur inattendue s'est produite.");
    } finally {
      setLoading(false);
    }
  };

  const handleRemboursement = async (item: IDetteSerialized) => {
    if (
      !confirm(
        `Marquer la dette envers ${item.fournisseurNom} (${item.reference}) comme remboursée ?`,
      )
    )
      return;
    setActionMessage("");
    try {
      const result = await marquerRemboursee(item._id);
      if (!result.success) {
        setActionMessage(result.message);
        return;
      }
      router.refresh();
    } catch {
      setActionMessage("Une erreur inattendue s'est produite.");
    }
  };

  return (
    <>
      <ResourcePageShell
        title="Dettes"
        description={
          initialData?.anneeLabel
            ? `Exercice ${initialData.anneeLabel}${initialData.storeDesignation ? ` — ${initialData.storeDesignation}` : ""}`
            : "Argent que vous devez à vos fournisseurs"
        }
        breadcrumbs={
          <>
            <PageBreadcrumb pageTitle="Dettes" />
            {role === "TENANT" && <ArgentTabs slug={slug} />}
          </>
        }
        metrics={
          <ArgentSummary
            label="Reste à payer"
            main={<MoneyTotal lines={toLines(enCours)} rate={rate} />}
            details={[
              { label: "Dettes en cours", value: enCours.length },
              {
                label: "Déjà remboursées",
                value: <MoneyTotal lines={toLines(remboursees)} rate={rate} />,
              },
              ...(litigieuses.length > 0
                ? [
                    {
                      label: "Litigieuses",
                      value: <MoneyTotal lines={toLines(litigieuses)} rate={rate} />,
                    },
                  ]
                : []),
            ]}
          />
        }
        toolbar={
          <div className="flex items-center justify-end">
            <button type="button" onClick={openForm} className={btnPrimary}>
              <PlusIcon aria-hidden="true" />
              Ajouter une dette
            </button>
          </div>
        }
        filters={
          items.length > 0 ? (
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <Label htmlFor="det-filtre-statut">Statut</Label>
                <select
                  id="det-filtre-statut"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as "" | DetteStatus)}
                  className={`${fieldClass} min-w-44`}
                >
                  <option value="">Tous</option>
                  <option value="EN_COURS">En cours</option>
                  <option value="REMBOURSEE">Remboursées</option>
                  <option value="LITIGIEUSE">Litigieuses</option>
                </select>
              </div>
              <p className="pb-3 text-body text-gray-600 dark:text-gray-400">
                {visible.length} dette{visible.length > 1 ? "s" : ""}
              </p>
            </div>
          ) : undefined
        }
        content={
          <>
            {actionMessage && (
              <p role="alert" className="mb-3 text-body text-error-600 dark:text-error-400">
                {actionMessage}
              </p>
            )}
            {items.length === 0 ? (
              <div className="rounded-xl border border-gray-200 dark:border-gray-800">
                <EmptyState
                  title="Aucune dette"
                  description="Enregistrez une dette dès que vous empruntez ou achetez à crédit."
                  action={{ label: "Ajouter une dette", onClick: openForm }}
                />
              </div>
            ) : visible.length === 0 ? (
              <div className="rounded-xl border border-gray-200 p-8 text-center text-body text-gray-600 dark:border-gray-800 dark:text-gray-400">
                Aucune dette ne correspond à ce statut.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
                <table className="w-full min-w-[760px] text-body">
                  <thead className="bg-gray-50 text-left font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                    <tr>
                      <th scope="col" className="px-4 py-3">Fournisseur</th>
                      <th scope="col" className="px-4 py-3">Désignation</th>
                      <th scope="col" className="px-4 py-3">Échéance</th>
                      <th scope="col" className="px-4 py-3">Statut</th>
                      <th scope="col" className="px-4 py-3 text-right">Montant</th>
                      <th scope="col" className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {visible.map((item) => {
                      const late =
                        item.status === "EN_COURS" &&
                        new Date(item.dateEcheance).getTime() < now;
                      return (
                        <tr
                          key={item._id}
                          className="bg-white hover:bg-gray-50 dark:bg-gray-900 dark:hover:bg-gray-800"
                        >
                          <td className="px-4 py-3">
                            <div className="font-medium text-gray-900 dark:text-white">
                              {item.fournisseurNom}
                            </div>
                            <div className="text-body text-gray-500 dark:text-gray-400">
                              {item.fournisseurTel || item.reference}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                            {item.designation}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {new Date(item.dateEcheance).toLocaleDateString("fr-FR")}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1.5">
                              <Badge color={STATUS_COLOR[item.status]}>
                                {STATUS_LABEL[item.status]}
                              </Badge>
                              {late && <Badge color="error">En retard</Badge>}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-medium">
                            {isCurrency(item.currency) ? (
                              <Money
                                amount={item.montant}
                                currency={item.currency}
                                rate={rate}
                                showOriginal
                              />
                            ) : (
                              `${item.montant} ${item.currency}`
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {item.status === "EN_COURS" && (
                              <button
                                type="button"
                                onClick={() => handleRemboursement(item)}
                                aria-label={`Marquer la dette ${item.reference} comme remboursée`}
                                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-success-300 px-3 text-body font-medium text-success-700 hover:bg-success-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-success-700 dark:text-success-400 dark:hover:bg-success-500/10"
                              >
                                <CheckLineIcon aria-hidden="true" />
                                Remboursée
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        }
      />

      <Drawer
        loading={loading}
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Nouvelle dette"
        description={`Étape ${step + 1} sur ${STEPS.length} : ${STEPS[step].title}. ${STEPS[step].hint}`}
      >
        <div className="mb-6 flex gap-2" aria-hidden="true">
          {STEPS.map((s, i) => (
            <div
              key={s.title}
              className={`h-1.5 flex-1 rounded-full ${
                i <= step ? "bg-brand-500" : "bg-gray-200 dark:bg-gray-700"
              }`}
            />
          ))}
        </div>

        {step === 0 && (
          <div className="space-y-4">
            <div>
              <Label htmlFor="det-fournisseur">Nom du fournisseur *</Label>
              <Input
                id="det-fournisseur"
                required
                value={form.fournisseurNom}
                onChange={(e) => setForm({ ...form, fournisseurNom: e.target.value })}
                placeholder="Par exemple : Grossiste Kasongo"
              />
            </div>
            <div>
              <Label htmlFor="det-tel">Téléphone du fournisseur</Label>
              <Input
                id="det-tel"
                type="tel"
                autoComplete="off"
                value={form.fournisseurTel}
                onChange={(e) => setForm({ ...form, fournisseurTel: e.target.value })}
                placeholder="+243…"
              />
            </div>
            <div>
              <Label htmlFor="det-designation">Objet de la dette *</Label>
              <Input
                id="det-designation"
                required
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                placeholder="Par exemple : marchandises achetées à crédit"
              />
            </div>
            {message && (
              <p role="alert" className="text-body text-error-600 dark:text-error-400">
                {message}
              </p>
            )}
            <button type="button" onClick={nextStep} className={`${btnPrimary} w-full`}>
              Suivant
            </button>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="det-montant">Montant dû *</Label>
                <Input
                  id="det-montant"
                  type="number"
                  min="0"
                  step={0.01}
                  required
                  value={form.montant}
                  onChange={(e) => setForm({ ...form, montant: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="det-devise">Devise *</Label>
                <select
                  id="det-devise"
                  value={form.currency}
                  onChange={(e) =>
                    setForm({ ...form, currency: e.target.value as Currency })
                  }
                  className={fieldClass}
                >
                  <option value="CDF">CDF</option>
                  <option value="USD">USD</option>
                </select>
              </div>
            </div>
            <div>
              <Label htmlFor="det-echeance">Date d&apos;échéance *</Label>
              <Input
                id="det-echeance"
                type="date"
                required
                value={form.dateEcheance}
                onChange={(e) => setForm({ ...form, dateEcheance: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="det-description">Description</Label>
              <textarea
                id="det-description"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-3 text-body focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:bg-gray-900"
              />
            </div>
            {message && (
              <p role="alert" className="text-body text-error-600 dark:text-error-400">
                {message}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setStep(0);
                  setMessage("");
                }}
                className={`${btnSecondary} flex-1`}
              >
                Retour
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={submit}
                className={`${btnPrimary} flex-1`}
              >
                {loading ? "Enregistrement…" : "Enregistrer"}
              </button>
            </div>
          </div>
        )}
      </Drawer>
    </>
  );
}
