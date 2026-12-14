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
import { PlusIcon } from "@/icons";
import { isCurrency, type Currency } from "@/lib/utils/money";

import { createFonds } from "@/actions/fonds.actions";

/* ── Types locaux ─────────────────────────────────────────── */

type FondsType = "APPORT" | "RETRAIT";
type FondsStatus = "VALIDE" | "ANNULE";

interface IFondsSerialized {
  _id: string;
  shopId: string;
  anneeId: string;
  libelle: string;
  montant: number;
  currency: string;
  type: FondsType;
  reference: string;
  dateOperation: string;
  status: FondsStatus;
  description?: string;
  createdAt: string;
}

const TYPE_LABEL: Record<FondsType, string> = {
  APPORT: "Apport",
  RETRAIT: "Retrait",
};
const STATUS_LABEL: Record<FondsStatus, string> = {
  VALIDE: "Validé",
  ANNULE: "Annulé",
};

const btnPrimary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 text-body font-medium text-white hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:opacity-50";
const fieldClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-body text-gray-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/* ── Composant ────────────────────────────────────────────── */

export default function FondsClient({
  shopId,
  anneeId,
  slug,
  exerciceLabel,
  rate,
  initialData,
}: {
  shopId: string;
  anneeId: string;
  slug: string | null;
  exerciceLabel: string | null;
  rate: number;
  initialData: IFondsSerialized[] | null;
}) {
  const router = useRouter();
  const { currency: preferred } = useCurrency();
  const today = new Date().toISOString().split("T")[0];
  const makeForm = () => ({
    libelle: "",
    type: "APPORT" as FondsType,
    montant: "",
    currency: preferred as Currency,
    dateOperation: today,
    description: "",
  });

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(makeForm);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [typeFilter, setTypeFilter] = useState<"" | FondsType>("");
  const [statusFilter, setStatusFilter] = useState<"" | FondsStatus>("");

  const items: IFondsSerialized[] = initialData ?? [];

  const valid = items.filter((i) => i.status === "VALIDE");
  const apportLines = valid
    .filter((i) => i.type === "APPORT")
    .map((i) => ({ amount: i.montant, currency: i.currency }));
  const retraitLines = valid
    .filter((i) => i.type === "RETRAIT")
    .map((i) => ({ amount: i.montant, currency: i.currency }));
  const soldeLines = [
    ...apportLines,
    ...retraitLines.map((l) => ({ ...l, amount: -l.amount })),
  ];

  const visible = items.filter(
    (i) =>
      (!typeFilter || i.type === typeFilter) &&
      (!statusFilter || i.status === statusFilter),
  );

  const openForm = () => {
    setForm(makeForm());
    setMessage("");
    setOpen(true);
  };

  const submit = async () => {
    const montant = Number(form.montant.replace(",", "."));
    if (!form.libelle.trim()) {
      setMessage("Indiquez un libellé pour cette opération.");
      return;
    }
    if (!Number.isFinite(montant) || montant <= 0) {
      setMessage("Le montant doit être supérieur à 0.");
      return;
    }
    if (!form.dateOperation) {
      setMessage("Indiquez la date de l'opération.");
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const result = await createFonds({ ...form, montant, shopId, anneeId });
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

  return (
    <>
      <ResourcePageShell
        title="Fonds propres"
        description={
          exerciceLabel
            ? `Exercice ${exerciceLabel}. Argent que vous apportez dans l'entreprise ou que vous en retirez.`
            : "Argent que vous apportez dans l'entreprise ou que vous en retirez."
        }
        breadcrumbs={
          <>
            <PageBreadcrumb pageTitle="Fonds propres" />
            <ArgentTabs slug={slug} />
          </>
        }
        metrics={
          anneeId ? (
            <ArgentSummary
              label="Fonds propres"
              main={<MoneyTotal lines={soldeLines} rate={rate} />}
              details={[
                {
                  label: "Apports validés",
                  value: <MoneyTotal lines={apportLines} rate={rate} />,
                },
                {
                  label: "Retraits validés",
                  value: <MoneyTotal lines={retraitLines} rate={rate} />,
                },
                { label: "Opérations", value: items.length },
              ]}
            />
          ) : undefined
        }
        toolbar={
          anneeId ? (
            <div className="flex items-center justify-end">
              <button type="button" onClick={openForm} className={btnPrimary}>
                <PlusIcon aria-hidden="true" />
                Ajouter une opération
              </button>
            </div>
          ) : undefined
        }
        filters={
          items.length > 0 ? (
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <Label htmlFor="fon-filtre-type">Type</Label>
                <select
                  id="fon-filtre-type"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as "" | FondsType)}
                  className={`${fieldClass} min-w-40`}
                >
                  <option value="">Tous</option>
                  <option value="APPORT">Apports</option>
                  <option value="RETRAIT">Retraits</option>
                </select>
              </div>
              <div>
                <Label htmlFor="fon-filtre-statut">Statut</Label>
                <select
                  id="fon-filtre-statut"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as "" | FondsStatus)}
                  className={`${fieldClass} min-w-40`}
                >
                  <option value="">Tous</option>
                  <option value="VALIDE">Validés</option>
                  <option value="ANNULE">Annulés</option>
                </select>
              </div>
              <p className="pb-3 text-body text-gray-600 dark:text-gray-400">
                {visible.length} opération{visible.length > 1 ? "s" : ""}
              </p>
            </div>
          ) : undefined
        }
        content={
          !anneeId ? (
            <div className="rounded-xl border border-gray-200 dark:border-gray-800">
              <EmptyState
                title="Aucun exercice"
                description="Créez un exercice pour pouvoir enregistrer vos apports et retraits."
                action={{ label: "Créer un exercice", href: "/annees" }}
              />
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-gray-200 dark:border-gray-800">
              <EmptyState
                title="Aucun apport ni retrait"
                description="Notez l'argent que vous mettez dans l'entreprise ou que vous en retirez."
                action={{ label: "Ajouter une opération", onClick: openForm }}
              />
            </div>
          ) : visible.length === 0 ? (
            <div className="rounded-xl border border-gray-200 p-8 text-center text-body text-gray-600 dark:border-gray-800 dark:text-gray-400">
              Aucune opération ne correspond à ces filtres.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
              <table className="w-full min-w-[640px] text-body">
                <thead className="bg-gray-50 text-left font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                  <tr>
                    <th scope="col" className="px-4 py-3">Libellé</th>
                    <th scope="col" className="px-4 py-3">Type</th>
                    <th scope="col" className="px-4 py-3">Date</th>
                    <th scope="col" className="px-4 py-3">Statut</th>
                    <th scope="col" className="px-4 py-3 text-right">Montant</th>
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
                          {item.libelle}
                        </div>
                        <div className="text-body text-gray-500 dark:text-gray-400">
                          {item.reference}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge color={item.type === "APPORT" ? "success" : "error"}>
                          {TYPE_LABEL[item.type]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {new Date(item.dateOperation).toLocaleDateString("fr-FR")}
                      </td>
                      <td className="px-4 py-3">
                        <Badge color={item.status === "VALIDE" ? "success" : "light"}>
                          {STATUS_LABEL[item.status]}
                        </Badge>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
      />

      <Drawer
        loading={loading}
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Nouvelle opération de fonds"
        description="Enregistrez un apport ou un retrait de fonds."
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="fon-libelle">Libellé *</Label>
            <Input
              id="fon-libelle"
              required
              value={form.libelle}
              onChange={(e) => setForm({ ...form, libelle: e.target.value })}
              placeholder="Par exemple : apport de départ"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="fon-type">Type *</Label>
              <select
                id="fon-type"
                value={form.type}
                onChange={(e) =>
                  setForm({ ...form, type: e.target.value as FondsType })
                }
                className={fieldClass}
              >
                <option value="APPORT">Apport (j&apos;ajoute de l&apos;argent)</option>
                <option value="RETRAIT">Retrait (je retire de l&apos;argent)</option>
              </select>
            </div>
            <div>
              <Label htmlFor="fon-devise">Devise *</Label>
              <select
                id="fon-devise"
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="fon-montant">Montant *</Label>
              <Input
                id="fon-montant"
                type="number"
                min="0"
                step={0.01}
                required
                value={form.montant}
                onChange={(e) => setForm({ ...form, montant: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="fon-date">Date de l&apos;opération *</Label>
              <Input
                id="fon-date"
                type="date"
                required
                value={form.dateOperation}
                onChange={(e) =>
                  setForm({ ...form, dateOperation: e.target.value })
                }
              />
            </div>
          </div>
          <div>
            <Label htmlFor="fon-description">Description</Label>
            <textarea
              id="fon-description"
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
