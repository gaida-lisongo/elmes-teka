"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import ArgentSummary, { MoneyTotals } from "@/components/common/ArgentSummary";
import ArgentTabs from "@/components/common/ArgentTabs";
import EmptyState from "@/components/common/EmptyState";
import Money from "@/components/common/Money";
import Select from "@/components/form/Select";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ResourcePageShell from "@/components/common/ResourcePageShell";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Badge from "@/components/ui/badge/Badge";
import { Drawer } from "@/components/ui/drawer";
import { useCurrency } from "@/context/CurrencyContext";
import { formCurrency } from "@/lib/utils/money";
import { PencilIcon, PlusIcon, TrashBinIcon } from "@/icons";

import {
  createImmobilisation,
  updateImmobilisation,
  deleteImmobilisation,
} from "@/actions/immobilisations.actions";

/* ── Types locaux ─────────────────────────────────────────── */

type ImmobilisationCategorie =
  | "MOBILIER"
  | "MATERIEL"
  | "VEHICULE"
  | "IMMEUBLE"
  | "AUTRE";

type ImmobilisationStatus = "ACTIF" | "CEDE" | "AMORTI";

interface IImmobilisationSerialized {
  _id: string;
  shopId: string;
  anneeId: string;
  designation: string;
  categorie: ImmobilisationCategorie;
  valeurAchat: number;
  dureeVieAns: number;
  valeurNette: number;
  currency: "USD" | "CDF";
  dateAcquisition: string;
  reference: string;
  status: ImmobilisationStatus;
  description?: string;
  createdAt: string;
}

const CATEGORIES: ImmobilisationCategorie[] = [
  "MOBILIER",
  "MATERIEL",
  "VEHICULE",
  "IMMEUBLE",
  "AUTRE",
];
const CATEGORIE_LABEL: Record<ImmobilisationCategorie, string> = {
  MOBILIER: "Mobilier",
  MATERIEL: "Matériel",
  VEHICULE: "Véhicule",
  IMMEUBLE: "Immeuble",
  AUTRE: "Autre",
};

const STATUSES: ImmobilisationStatus[] = ["ACTIF", "CEDE", "AMORTI"];
const STATUS_LABEL: Record<ImmobilisationStatus, string> = {
  ACTIF: "Actif",
  CEDE: "Cédé",
  AMORTI: "Amorti",
};
const STATUS_COLOR: Record<ImmobilisationStatus, "success" | "warning" | "light"> = {
  ACTIF: "success",
  CEDE: "warning",
  AMORTI: "light",
};

const STEPS = [
  { title: "Informations générales", hint: "Quel bien avez-vous acquis ?" },
  { title: "Détails financiers", hint: "Combien a-t-il coûté, sur combien d'années le compter ?" },
];

const btnPrimary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 text-body font-medium text-white hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:opacity-50";
const btnSecondary =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-gray-300 px-4 text-body font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800";
const iconBtn =
  "inline-flex h-11 w-11 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500";
const fieldClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-body text-gray-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/* ── Composant ────────────────────────────────────────────── */

export default function ImmobilisationsClient({
  shopId,
  anneeId,
  slug,
  exerciceLabel,
  initialData,
}: {
  shopId: string;
  anneeId: string;
  slug: string | null;
  exerciceLabel: string | null;
  initialData: IImmobilisationSerialized[] | null;
}) {
  const router = useRouter();
  const { preference } = useCurrency();
  const makeForm = () => ({
    designation: "",
    categorie: "MATERIEL" as ImmobilisationCategorie,
    valeurAchat: "",
    currency: formCurrency(preference),
    dureeVieAns: "1",
    dateAcquisition: new Date().toISOString().split("T")[0],
    description: "",
    status: "ACTIF" as ImmobilisationStatus,
  });

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(makeForm);
  const [message, setMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [categorieFilter, setCategorieFilter] = useState<"" | ImmobilisationCategorie>("");
  const [statusFilter, setStatusFilter] = useState<"" | ImmobilisationStatus>("");

  const items: IImmobilisationSerialized[] = initialData ?? [];

  const actifs = items.filter((i) => i.status === "ACTIF");
  const visible = items.filter(
    (i) =>
      (!categorieFilter || i.categorie === categorieFilter) &&
      (!statusFilter || i.status === statusFilter),
  );

  const openCreate = () => {
    setEditingId(null);
    setForm(makeForm());
    setMessage("");
    setStep(0);
    setOpen(true);
  };

  const openEdit = (item: IImmobilisationSerialized) => {
    setEditingId(item._id);
    setForm({
      designation: item.designation,
      categorie: item.categorie,
      valeurAchat: String(item.valeurAchat),
      currency: item.currency ?? "CDF",
      dureeVieAns: String(item.dureeVieAns),
      dateAcquisition: item.dateAcquisition.split("T")[0],
      description: item.description ?? "",
      status: item.status,
    });
    setMessage("");
    setStep(0);
    setOpen(true);
  };

  const nextStep = () => {
    if (!form.designation.trim()) {
      setMessage("Indiquez le nom du bien (par exemple : ordinateur portable).");
      return;
    }
    setMessage("");
    setStep(1);
  };

  const submit = async () => {
    if (!form.designation.trim()) {
      setStep(0);
      setMessage("Indiquez le nom du bien (par exemple : ordinateur portable).");
      return;
    }
    const valeurAchat = Number(form.valeurAchat.replace(",", "."));
    const dureeVieAns = Number(form.dureeVieAns);
    if (!Number.isFinite(valeurAchat) || valeurAchat <= 0) {
      setMessage("La valeur d'achat doit être supérieure à 0.");
      return;
    }
    if (!Number.isInteger(dureeVieAns) || dureeVieAns < 1) {
      setMessage("La durée de vie doit être d'au moins 1 an, en nombre entier.");
      return;
    }
    if (!form.dateAcquisition) {
      setMessage("Indiquez la date d'acquisition.");
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const payload = {
        designation: form.designation,
        categorie: form.categorie,
        valeurAchat,
        currency: form.currency,
        dureeVieAns,
        dateAcquisition: form.dateAcquisition,
        description: form.description,
        status: form.status,
      };
      const result = editingId
        ? await updateImmobilisation(editingId, payload)
        : await createImmobilisation({ ...payload, shopId, anneeId });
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

  const handleDelete = async (item: IImmobilisationSerialized) => {
    if (!confirm(`Supprimer l'immobilisation « ${item.designation} » ? Cette action est définitive.`))
      return;
    setActionMessage("");
    try {
      const result = await deleteImmobilisation(item._id);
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
        title="Immobilisations"
        description={
          exerciceLabel
            ? `Exercice ${exerciceLabel}. Biens durables de l'entreprise : matériel, mobilier, véhicules, immeubles.`
            : "Biens durables de l'entreprise : matériel, mobilier, véhicules, immeubles."
        }
        breadcrumbs={
          <>
            <PageBreadcrumb pageTitle="Immobilisations" />
            <ArgentTabs slug={slug} />
          </>
        }
        metrics={
          anneeId ? (
            <ArgentSummary
              label="Valeur nette des biens actifs"
              main={
                <MoneyTotals
                  lines={actifs.map((i) => ({ amount: i.valeurNette, currency: i.currency ?? "CDF" }))}
                />
              }
              details={[
                {
                  label: "Valeur d'achat des biens actifs",
                  value: (
                    <MoneyTotals
                      lines={actifs.map((i) => ({ amount: i.valeurAchat, currency: i.currency ?? "CDF" }))}
                    />
                  ),
                },
                { label: "Biens actifs", value: actifs.length },
                {
                  label: "Cédés ou amortis",
                  value: items.length - actifs.length,
                },
              ]}
            />
          ) : undefined
        }
        toolbar={
          anneeId ? (
            <div className="flex items-center justify-end">
              <button type="button" onClick={openCreate} className={btnPrimary}>
                <PlusIcon aria-hidden="true" />
                Ajouter un bien
              </button>
            </div>
          ) : undefined
        }
        filters={
          items.length > 0 ? (
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <Label htmlFor="imm-filtre-categorie">Catégorie</Label>
                <select
                  id="imm-filtre-categorie"
                  value={categorieFilter}
                  onChange={(e) =>
                    setCategorieFilter(e.target.value as "" | ImmobilisationCategorie)
                  }
                  className={`${fieldClass} min-w-44`}
                >
                  <option value="">Toutes</option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORIE_LABEL[c]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="imm-filtre-statut">Statut</Label>
                <select
                  id="imm-filtre-statut"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as "" | ImmobilisationStatus)
                  }
                  className={`${fieldClass} min-w-40`}
                >
                  <option value="">Tous</option>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
              </div>
              <p className="pb-3 text-body text-gray-600 dark:text-gray-400">
                {visible.length} bien{visible.length > 1 ? "s" : ""}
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
            {!anneeId ? (
              <div className="rounded-xl border border-gray-200 dark:border-gray-800">
                <EmptyState
                  title="Aucun exercice"
                  description="Créez un exercice pour pouvoir enregistrer vos biens."
                  action={{ label: "Créer un exercice", href: "/annees" }}
                />
              </div>
            ) : items.length === 0 ? (
              <div className="rounded-xl border border-gray-200 dark:border-gray-800">
                <EmptyState
                  title="Aucun bien enregistré"
                  description="Ajoutez le matériel, le mobilier ou les véhicules qui servent durablement à votre activité."
                  action={{ label: "Ajouter un bien", onClick: openCreate }}
                />
              </div>
            ) : visible.length === 0 ? (
              <div className="rounded-xl border border-gray-200 p-8 text-center text-body text-gray-600 dark:border-gray-800 dark:text-gray-400">
                Aucun bien ne correspond à ces filtres.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
                <table className="w-full min-w-[820px] text-body">
                  <thead className="bg-gray-50 text-left font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                    <tr>
                      <th scope="col" className="px-4 py-3">Bien</th>
                      <th scope="col" className="px-4 py-3">Catégorie</th>
                      <th scope="col" className="px-4 py-3">Acquisition</th>
                      <th scope="col" className="px-4 py-3 text-right">Durée</th>
                      <th scope="col" className="px-4 py-3 text-right">Valeur d&apos;achat</th>
                      <th scope="col" className="px-4 py-3 text-right">Valeur nette</th>
                      <th scope="col" className="px-4 py-3">Statut</th>
                      <th scope="col" className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {visible.map((item) => (
                      <tr
                        key={item._id}
                        className="bg-white hover:bg-gray-50 dark:bg-gray-900 dark:hover:bg-gray-800"
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium text-gray-900 dark:text-white">
                            {item.designation}
                          </div>
                          <div className="text-body text-gray-500 dark:text-gray-400">
                            {item.reference}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                          {CATEGORIE_LABEL[item.categorie] ?? item.categorie}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {new Date(item.dateAcquisition).toLocaleDateString("fr-FR")}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                          {item.dureeVieAns} an{item.dureeVieAns > 1 ? "s" : ""}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Money amount={item.valeurAchat} currency={item.currency ?? "CDF"} />
                        </td>
                        <td className="px-4 py-3 text-right font-medium">
                          <Money amount={item.valeurNette} currency={item.currency ?? "CDF"} />
                        </td>
                        <td className="px-4 py-3">
                          <Badge color={STATUS_COLOR[item.status]}>
                            {STATUS_LABEL[item.status]}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              aria-label={`Modifier ${item.designation}`}
                              className={`${iconBtn} text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-800`}
                            >
                              <PencilIcon aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              aria-label={`Supprimer ${item.designation}`}
                              className={`${iconBtn} text-error-600 hover:bg-error-50 dark:text-error-400 dark:hover:bg-error-500/10`}
                            >
                              <TrashBinIcon aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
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
        title={editingId ? "Modifier le bien" : "Nouveau bien"}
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
              <Label htmlFor="imm-designation">Nom du bien *</Label>
              <Input
                id="imm-designation"
                required
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                placeholder="Par exemple : ordinateur portable"
              />
            </div>
            <div>
              <Label htmlFor="imm-categorie">Catégorie *</Label>
              <select
                id="imm-categorie"
                value={form.categorie}
                onChange={(e) =>
                  setForm({ ...form, categorie: e.target.value as ImmobilisationCategorie })
                }
                className={fieldClass}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORIE_LABEL[c]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="imm-description">Description</Label>
              <textarea
                id="imm-description"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-3 text-body focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:bg-gray-900"
              />
            </div>
            {editingId && (
              <div>
                <Label htmlFor="imm-statut">Statut</Label>
                <select
                  id="imm-statut"
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as ImmobilisationStatus })
                  }
                  className={fieldClass}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
              </div>
            )}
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
                <Label htmlFor="imm-valeur">Valeur d&apos;achat *</Label>
                <Input
                  id="imm-valeur"
                  type="number"
                  min="0"
                  step={0.01}
                  required
                  value={form.valeurAchat}
                  onChange={(e) => setForm({ ...form, valeurAchat: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="imm-currency">Devise *</Label>
                <Select
                  id="imm-currency"
                  options={[
                    { value: "CDF", label: "CDF (franc congolais)" },
                    { value: "USD", label: "USD (dollar)" },
                  ]}
                  defaultValue={form.currency}
                  onChange={(value) =>
                    setForm({ ...form, currency: value === "USD" ? "USD" : "CDF" })
                  }
                />
              </div>
              <div>
                <Label htmlFor="imm-duree">Durée de vie (ans) *</Label>
                <Input
                  id="imm-duree"
                  type="number"
                  min="1"
                  step={1}
                  required
                  value={form.dureeVieAns}
                  onChange={(e) => setForm({ ...form, dureeVieAns: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="imm-date">Date d&apos;acquisition *</Label>
              <Input
                id="imm-date"
                type="date"
                required
                value={form.dateAcquisition}
                onChange={(e) =>
                  setForm({ ...form, dateAcquisition: e.target.value })
                }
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
