"use client";

import { useState, useCallback } from "react";
import ResourcePageShell from "@/components/common/ResourcePageShell";
import { Drawer } from "@/components/ui/drawer";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Money from "@/components/common/Money";
import EmptyState from "@/components/common/EmptyState";
import { MoneyTotals } from "@/components/common/ArgentSummary";
import { useCurrency } from "@/context/CurrencyContext";
import {
  CURRENCIES,
  formCurrency,
  isCurrency,
  type Currency,
} from "@/lib/utils/money";
import {
  PlusIcon,
  TrashBinIcon,
  CloseLineIcon,
  DollarLineIcon,
} from "@/icons";
import {
  createExpense,
  cancelExpense,
  listExpenses,
} from "@/actions/workspace.actions";

/* ------------------------------------------------------------------ */
/*  Types                                                             */
/* ------------------------------------------------------------------ */
interface ExpenseLine {
  category?: string;
  nature?: string;
  libelle: string;
  amount: number;
  observation?: string;
}

interface ExpenseItem {
  id: string;
  reference: string;
  lines: ExpenseLine[];
  totalAmount: number;
  currency: string;
  status: string;
  createdAt: string;
  canEdit: boolean;
}

interface ExpensesData {
  summary: {
    pendingCount: number;
    approvedCount: number;
    byCurrency: Array<{ currency: string; amount: number }>;
  };
  items: ExpenseItem[];
  total: number;
  page: number;
  totalPages: number;
}

interface Props {
  slug: string;
  header: { store: { designation: string }; annee: { slug: string } };
  initialData: ExpensesData | null;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */
const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  PENDING: {
    label: "En attente",
    className:
      "bg-warning-50 text-warning-600 dark:bg-warning-500/10 dark:text-warning-400",
  },
  APPROVED: {
    label: "Approuvée",
    className:
      "bg-success-50 text-success-600 dark:bg-success-500/10 dark:text-success-400",
  },
  REJECTED: {
    label: "Rejetée",
    className:
      "bg-error-50 text-error-600 dark:bg-error-500/10 dark:text-error-400",
  },
  CANCELLED: {
    label: "Annulée",
    className:
      "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400",
  },
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                    */
/* ------------------------------------------------------------------ */
function Metric({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900">
      <p className="text-body font-medium text-gray-500">{label}</p>
      <div className="mt-1 text-value font-bold tabular-nums text-gray-800 dark:text-white/90">
        {value}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main component                                                    */
/* ------------------------------------------------------------------ */
export default function ExpensesClient({
  slug,
  header,
  initialData,
}: Props) {
  const { preference } = useCurrency();
  const [data, setData] = useState<ExpensesData | null>(initialData);
  // La page serveur relit le cookie de devise après router.refresh().
  const [seen, setSeen] = useState(initialData);
  if (seen !== initialData) {
    setSeen(initialData);
    setData(initialData);
  }

  // Drawer
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<ExpenseLine[]>([
    { libelle: "", amount: 0, observation: "" },
  ]);
  const [currency, setCurrency] = useState<Currency>(formCurrency(preference));
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  /* ---- refresh ---- */
  const refreshData = useCallback(async () => {
    const r = await listExpenses(slug, 1, "", "");
    if (r.success) setData(r.data);
  }, [slug]);

  /* ---- actions ---- */
  const submit = async () => {
    setLoading(true);
    const r = await createExpense(slug, {
      currency,
      lines,
    });
    setLoading(false);
    setMessage(r.message);
    if (r.success) {
      setOpen(false);
      setLines([{ libelle: "", amount: 0, observation: "" }]);
      setCurrency(formCurrency(preference));
      refreshData();
    }
  };

  const handleCancel = async (id: string) => {
    await cancelExpense(slug, id);
    refreshData();
  };

  /* ---- computed ---- */
  const items: ExpenseItem[] = data?.items ?? [];

  // Synthèse calculée côté serveur sur la monnaie de travail : un total par devise.
  const totalsLines = (data?.summary.byCurrency ?? []).map((x) => ({
    amount: x.amount,
    currency: x.currency,
  }));

  const drawerTotal = lines.reduce((s, l) => s + (l.amount || 0), 0);

  /* ---- render ---- */
  return (
    <>
      <ResourcePageShell
        title="Dépenses"
        description={`${header.store.designation} — Exercice ${header.annee.slug}`}
        metrics={
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Metric label="Dépenses" value={data?.total ?? 0} />
              <Metric
                label="Total des dépenses"
                value={<MoneyTotals lines={totalsLines} emptyLabel="Aucune dépense" />}
              />
              <Metric
                label="En attente"
                value={data?.summary.pendingCount ?? 0}
              />
              <Metric
                label="Approuvées"
                value={data?.summary.approvedCount ?? 0}
              />
            </div>
          </div>
        }
        toolbar={
          <button
            onClick={() => {
              setOpen(true);
              setMessage("");
              setLines([{ libelle: "", amount: 0, observation: "" }]);
              setCurrency(formCurrency(preference));
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-600"
          >
            <PlusIcon className="h-4 w-4" />
            Nouvelle dépense
          </button>
        }
        content={
          items.length > 0 ? (
            <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((x) => {
                const cfg = STATUS_CONFIG[x.status] ?? STATUS_CONFIG.PENDING;
                const isCancelled = x.status === "CANCELLED";
                return (
                  <div
                    key={x.id}
                    className={`relative overflow-hidden rounded-xl border bg-white p-5 transition-all duration-200 hover:shadow-md dark:bg-gray-900 ${
                      isCancelled
                        ? "border-gray-200 opacity-60 dark:border-gray-700"
                        : x.status === "APPROVED"
                          ? "border-success-200 dark:border-success-800"
                          : x.status === "REJECTED"
                            ? "border-error-200 dark:border-error-800"
                            : "border-warning-200 dark:border-warning-800"
                    }`}
                  >
                    {/* Status + Date */}
                    <div className="mb-3 flex items-center justify-between">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-body font-medium ${cfg.className}`}
                      >
                        {cfg.label}
                      </span>
                      <span className="text-body text-gray-500">
                        {formatDate(x.createdAt)}
                      </span>
                    </div>

                    {/* Reference */}
                    <h4 className="text-sm font-bold text-gray-800 dark:text-white/90">
                      {x.reference}
                    </h4>

                    {/* Amount */}
                    <div className="mt-3 flex items-baseline gap-1">
                      <DollarLineIcon className="h-4 w-4 text-gray-400" />
                      <span className="text-xl font-bold text-gray-800 dark:text-white/90">
                        {isCurrency(x.currency) && (
                          <Money amount={x.totalAmount} currency={x.currency} />
                        )}
                      </span>
                    </div>

                    {/* Lines preview */}
                    <div className="mt-2 space-y-1">
                      {x.lines.slice(0, 3).map((l, i) => (
                        <p key={i} className="truncate text-body text-gray-500">
                          {l.libelle} —{" "}
                          {isCurrency(x.currency) && (
                            <Money amount={l.amount} currency={x.currency} />
                          )}
                        </p>
                      ))}
                      {x.lines.length > 3 && (
                        <p className="text-body text-gray-500">
                          +{x.lines.length - 3} autre(s) ligne(s)
                        </p>
                      )}
                    </div>

                    {/* Actions */}
                    {x.canEdit && x.status === "PENDING" && (
                      <div className="mt-4 border-t border-gray-100 pt-3 dark:border-gray-800">
                        <button
                          onClick={() => handleCancel(x.id)}
                          className="min-h-11 text-body font-medium text-error-500 transition-colors hover:text-error-600"
                        >
                          Annuler
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : undefined
        }
        emptyState={
          !items.length ? (
            <EmptyState
              title={
                preference === "ALL"
                  ? "Aucune dépense"
                  : `Aucune dépense en ${preference}`
              }
              description={
                preference === "ALL"
                  ? "Enregistrez une dépense pour garder une vue fiable sur les sorties de caisse."
                  : `Aucune dépense en ${preference} pour cette boutique. Changez de monnaie dans l'en-tête ou enregistrez une dépense.`
              }
              action={{
                label: "Nouvelle dépense",
                onClick: () => {
                  setOpen(true);
                  setMessage("");
                  setLines([{ libelle: "", amount: 0, observation: "" }]);
                  setCurrency(formCurrency(preference));
                },
              }}
            />
          ) : undefined
        }
      />

      {/* ================================================================ */}
      {/*  Drawer — Nouvelle depense                                       */}
      {/* ================================================================ */}
      <Drawer
        loading={loading}
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Nouvelle dépense"
        description={`Boutique ${header.store.designation}`}
        size="lg"
      >
        <div className="space-y-5">
          {/* Currency */}
          <div>
            <p id="expense-currency-label" className="mb-1.5 text-body font-medium text-gray-700 dark:text-gray-400">
              Devise de la dépense
            </p>
            <div
              role="radiogroup"
              aria-labelledby="expense-currency-label"
              className="flex rounded-lg border border-gray-300 dark:border-gray-700"
            >
              {CURRENCIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={currency === c}
                  onClick={() => setCurrency(c)}
                  className={`min-h-11 flex-1 px-4 text-body font-medium first:rounded-l-lg last:rounded-r-lg ${
                    currency === c
                      ? "bg-brand-500 text-white"
                      : "bg-white text-gray-600 hover:bg-gray-50 dark:bg-gray-900 dark:text-gray-400"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {/* Lines */}
          <div className="space-y-3">
            <p className="text-body font-medium text-gray-700 dark:text-gray-400">Lignes de dépense</p>
            {lines.map((l, i) => (
              <div
                key={i}
                className="space-y-3 rounded-xl border border-gray-200 p-4 dark:border-gray-700"
              >
                <div className="flex items-center justify-between">
                  <span className="text-body font-medium text-gray-500">
                    Ligne {i + 1}
                  </span>
                  {lines.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Supprimer la ligne ${i + 1}`}
                      onClick={() =>
                        setLines((a) => a.filter((_, j) => j !== i))
                      }
                      className="flex h-11 w-11 items-center justify-center rounded text-gray-400 hover:bg-gray-100 hover:text-error-500 dark:hover:bg-gray-800"
                    >
                      <TrashBinIcon className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <Label htmlFor={`expense-category-${i}`}>Catégorie de charge</Label>
                <select id={`expense-category-${i}`} value={l.category ?? "OTHER"} onChange={e => setLines(prev => prev.map((v, j) => j === i ? { ...v, category: e.target.value } : v))} className="min-h-11 w-full rounded-lg border p-2 text-sm dark:bg-gray-900">
                  <option value="RENT">Loyer</option><option value="SALARY">Salaires</option><option value="UTILITIES">Eau, électricité et internet</option><option value="TRANSPORT">Transport</option><option value="TAX">Taxes</option><option value="OTHER">Autres</option>
                </select>
                <Label htmlFor={`expense-nature-${i}`}>Nature de la charge</Label>
                <select id={`expense-nature-${i}`} value={l.nature ?? "VARIABLE"} onChange={e => setLines(prev => prev.map((v, j) => j === i ? { ...v, nature: e.target.value } : v))} className="min-h-11 w-full rounded-lg border p-2 text-sm dark:bg-gray-900">
                  <option value="FIXED">Charge fixe</option><option value="VARIABLE">Charge variable</option>
                </select>
                <Label htmlFor={`expense-label-${i}`}>Libellé</Label>
                <Input
                  id={`expense-label-${i}`}
                  placeholder="Ex. Transport, fournitures"
                  value={l.libelle}
                  onChange={(e) =>
                    setLines((a) =>
                      a.map((v, j) =>
                        j === i ? { ...v, libelle: e.target.value } : v,
                      ),
                    )
                  }
                />
                <Label htmlFor={`expense-amount-${i}`}>{`Montant (${currency})`}</Label>
                <Input
                  id={`expense-amount-${i}`}
                  type="number"
                  placeholder="Montant"
                  value={l.amount || ""}
                  onChange={(e) =>
                    setLines((a) =>
                      a.map((v, j) =>
                        j === i
                          ? { ...v, amount: Number(e.target.value) }
                          : v,
                      ),
                    )
                  }
                />
                <Label htmlFor={`expense-note-${i}`}>Observation (facultatif)</Label>
                <Input
                  id={`expense-note-${i}`}
                  placeholder="Précision utile"
                  value={l.observation}
                  onChange={(e) =>
                    setLines((a) =>
                      a.map((v, j) =>
                        j === i ? { ...v, observation: e.target.value } : v,
                      ),
                    )
                  }
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setLines((a) =>
                  a.concat({ libelle: "", amount: 0, observation: "" }),
                )
              }
              className="min-h-11 text-sm font-medium text-brand-500 hover:text-brand-600"
            >
              + Ajouter une ligne
            </button>
          </div>

          {/* Total */}
          <div className="flex items-center justify-between rounded-xl bg-gray-50 p-4 dark:bg-gray-800">
            <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Total
            </span>
            <span className="text-lg font-bold text-gray-800 dark:text-white/90">
              <Money amount={drawerTotal} currency={currency} />
            </span>
          </div>

          {/* Submit */}
          <button
            type="button"
            disabled={loading || !lines.some((l) => l.libelle && l.amount > 0)}
            onClick={submit}
            className="min-h-11 w-full rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-600 disabled:opacity-50"
          >
            {loading ? "Enregistrement…" : "Enregistrer la dépense"}
          </button>

          {message && (
            <div className="flex items-center gap-2 rounded-lg border border-error-200 bg-error-50 p-3 text-sm text-error-600 dark:border-error-800 dark:bg-error-500/10 dark:text-error-400">
              <CloseLineIcon className="h-4 w-4 shrink-0" />
              {message}
            </div>
          )}
        </div>
      </Drawer>
    </>
  );
}
