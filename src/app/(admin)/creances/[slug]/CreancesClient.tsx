"use client";

import Link from "next/link";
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

import { createCreance, marquerRecouvree } from "@/actions/creances.actions";

/* ── Types locaux ─────────────────────────────────────────── */

type CreanceStatus = "EN_COURS" | "RECOUVREE" | "CONTENTIEUX";

interface ICreanceSerialized {
  _id: string;
  shopId: string;
  anneeId: string;
  clientId: string;
  clientNom?: string;
  commandeId?: string;
  montant: number;
  currency: string;
  dateEcheance: string;
  dateCreation: string;
  status: CreanceStatus;
  reference: string;
  description?: string;
  createdAt: string;
}

interface ClientOption {
  id: string;
  nom: string;
}

interface CreancesData {
  items: ICreanceSerialized[];
  clients?: ClientOption[];
  anneeLabel?: string;
  storeDesignation?: string;
}

const STATUS_LABEL: Record<CreanceStatus, string> = {
  EN_COURS: "En cours",
  RECOUVREE: "Recouvrée",
  CONTENTIEUX: "Contentieux",
};
const STATUS_COLOR: Record<CreanceStatus, "warning" | "success" | "error"> = {
  EN_COURS: "warning",
  RECOUVREE: "success",
  CONTENTIEUX: "error",
};

const btnPrimary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 text-body font-medium text-white hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:opacity-50";
const fieldClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-body text-gray-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/* ── Composant ────────────────────────────────────────────── */

export default function CreancesClient({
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
  initialData: CreancesData | null;
  role: "TENANT" | "SALER";
}) {
  const router = useRouter();
  const { currency: preferred } = useCurrency();
  const makeForm = () => ({
    clientId: "",
    montant: "",
    currency: preferred as Currency,
    dateEcheance: "",
    description: "",
  });

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(makeForm);
  const [message, setMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [now] = useState(() => Date.now());
  const [statusFilter, setStatusFilter] = useState<"" | CreanceStatus>("");

  const items: ICreanceSerialized[] = initialData?.items ?? [];
  const clients: ClientOption[] = initialData?.clients ?? [];

  const enCours = items.filter((i) => i.status === "EN_COURS");
  const recouvrees = items.filter((i) => i.status === "RECOUVREE");
  const contentieux = items.filter((i) => i.status === "CONTENTIEUX");
  const toLines = (list: ICreanceSerialized[]) =>
    list.map((i) => ({ amount: i.montant, currency: i.currency }));

  const visible = items.filter((i) => !statusFilter || i.status === statusFilter);

  const openForm = () => {
    setForm(makeForm());
    setMessage("");
    setOpen(true);
  };

  const submit = async () => {
    const montant = Number(form.montant.replace(",", "."));
    if (!form.clientId) {
      setMessage("Choisissez le client qui vous doit cet argent.");
      return;
    }
    if (!Number.isFinite(montant) || montant <= 0) {
      setMessage("Le montant doit être supérieur à 0.");
      return;
    }
    if (!form.dateEcheance) {
      setMessage("Indiquez la date à laquelle le client doit payer.");
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const result = await createCreance({ ...form, montant, shopId, anneeId });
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

  const handleRecouvrement = async (item: ICreanceSerialized) => {
    const nom = item.clientNom || item.reference;
    if (!confirm(`Marquer la créance de ${nom} (${item.reference}) comme recouvrée ?`))
      return;
    setActionMessage("");
    try {
      const result = await marquerRecouvree(item._id);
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
        title="Créances"
        description={
          initialData?.anneeLabel
            ? `Exercice ${initialData.anneeLabel}${initialData.storeDesignation ? ` — ${initialData.storeDesignation}` : ""}`
            : "Argent que vos clients vous doivent"
        }
        breadcrumbs={
          <>
            <PageBreadcrumb pageTitle="Créances" />
            {role === "TENANT" && <ArgentTabs slug={slug} />}
          </>
        }
        metrics={
          <ArgentSummary
            label="Reste à recouvrer"
            main={<MoneyTotal lines={toLines(enCours)} rate={rate} />}
            details={[
              { label: "Créances en cours", value: enCours.length },
              {
                label: "Déjà recouvrées",
                value: <MoneyTotal lines={toLines(recouvrees)} rate={rate} />,
              },
              ...(contentieux.length > 0
                ? [
                    {
                      label: "En contentieux",
                      value: <MoneyTotal lines={toLines(contentieux)} rate={rate} />,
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
              Ajouter une créance
            </button>
          </div>
        }
        filters={
          items.length > 0 ? (
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <Label htmlFor="cre-filtre-statut">Statut</Label>
                <select
                  id="cre-filtre-statut"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as "" | CreanceStatus)}
                  className={`${fieldClass} min-w-44`}
                >
                  <option value="">Tous</option>
                  <option value="EN_COURS">En cours</option>
                  <option value="RECOUVREE">Recouvrées</option>
                  <option value="CONTENTIEUX">En contentieux</option>
                </select>
              </div>
              <p className="pb-3 text-body text-gray-600 dark:text-gray-400">
                {visible.length} créance{visible.length > 1 ? "s" : ""}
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
                  title="Aucune créance"
                  description="Notez ici l'argent qu'un client vous doit, pour ne pas oublier de le réclamer."
                  action={{ label: "Ajouter une créance", onClick: openForm }}
                />
              </div>
            ) : visible.length === 0 ? (
              <div className="rounded-xl border border-gray-200 p-8 text-center text-body text-gray-600 dark:border-gray-800 dark:text-gray-400">
                Aucune créance ne correspond à ce statut.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
                <table className="w-full min-w-[720px] text-body">
                  <thead className="bg-gray-50 text-left font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                    <tr>
                      <th scope="col" className="px-4 py-3">Client</th>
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
                              {item.clientNom || "Client"}
                            </div>
                            <div className="text-body text-gray-500 dark:text-gray-400">
                              {item.reference}
                            </div>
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
                                onClick={() => handleRecouvrement(item)}
                                aria-label={`Marquer la créance ${item.reference} comme recouvrée`}
                                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-success-300 px-3 text-body font-medium text-success-700 hover:bg-success-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-success-700 dark:text-success-400 dark:hover:bg-success-500/10"
                              >
                                <CheckLineIcon aria-hidden="true" />
                                Recouvrée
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
        title="Nouvelle créance"
        description="Enregistrez de l'argent qu'un client vous doit."
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="cre-client">Client *</Label>
            {clients.length > 0 ? (
              <select
                id="cre-client"
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                className={fieldClass}
              >
                <option value="">Choisir un client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-body text-gray-600 dark:text-gray-400">
                Aucun client n&apos;est enregistré.{" "}
                <Link href="/clients" className="font-medium text-brand-500 underline">
                  Voir les clients
                </Link>
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="cre-montant">Montant dû *</Label>
              <Input
                id="cre-montant"
                type="number"
                min="0"
                step={0.01}
                required
                value={form.montant}
                onChange={(e) => setForm({ ...form, montant: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="cre-devise">Devise *</Label>
              <select
                id="cre-devise"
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
            <Label htmlFor="cre-echeance">Date d&apos;échéance *</Label>
            <Input
              id="cre-echeance"
              type="date"
              required
              value={form.dateEcheance}
              onChange={(e) => setForm({ ...form, dateEcheance: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="cre-description">Description</Label>
            <textarea
              id="cre-description"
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
          <button
            type="button"
            disabled={loading}
            onClick={submit}
            className={`${btnPrimary} w-full`}
          >
            {loading ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </Drawer>
    </>
  );
}
