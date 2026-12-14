"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { archivePromotion, createPromotion, updatePromotion } from "@/actions/promotions.actions";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import EmptyState from "@/components/common/EmptyState";
import { MoneyTotals } from "@/components/common/ArgentSummary";
import ResourcePageShell from "@/components/common/ResourcePageShell";
import { Drawer } from "@/components/ui/drawer";
import { PlusIcon, TrashBinIcon } from "@/icons";

const emptyForm = {
  designation: "",
  description: "",
  code: "",
  reduction: 0,
  commandes: 1,
  status: "ACTIVE" as const,
};

interface PromotionItem {
  id: string;
  designation: string;
  description: string;
  code: string;
  reduction: number;
  commandes: number;
  credits: number;
  status: string;
  eligibleCount?: number;
  usedCount?: number;
}

interface ClientMetrics {
  customers: number;
  buyingCustomers: number;
  inactiveCustomers: number;
  orders: number;
  revenue: Array<{ currency: string; amount: number }>;
}

interface InitialData {
  metrics: ClientMetrics;
  items: PromotionItem[];
}

export default function ClientsClient({ initialData }: { initialData: InitialData }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<typeof emptyForm>(emptyForm);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const edit = (item: PromotionItem) => {
    setEditingId(item.id);
    setForm({
      designation: item.designation,
      description: item.description,
      code: item.code,
      reduction: item.reduction,
      commandes: item.commandes,
      status: item.status as typeof emptyForm.status,
    });
    setMessage("");
    setOpen(true);
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setMessage("");
    setOpen(true);
  };

  const submit = async () => {
    setLoading(true);
    setMessage("");
    const result = editingId
      ? await updatePromotion(editingId, form)
      : await createPromotion(form);
    setLoading(false);
    setMessage(result.message);
    if (result.success) {
      setOpen(false);
      router.refresh();
    }
  };

  const { metrics } = initialData;
  const activeRate =
    metrics.customers > 0
      ? Math.round((metrics.buyingCustomers / metrics.customers) * 100)
      : 0;

  return (
    <>
      <ResourcePageShell
        title="Clients et promotions"
        description="Segmentez et récompensez vos meilleurs clients selon leurs achats."
        metrics={
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
              <p className="text-body text-gray-500">Clients enregistrés</p>
              <strong className="mt-1 block text-section tabular-nums text-brand-800 dark:text-white">
                {metrics.customers.toLocaleString("fr-FR")}
              </strong>
              <p className="mt-1 text-body text-gray-500">
                dont {metrics.buyingCustomers.toLocaleString("fr-FR")} ont déjà acheté ({activeRate} %)
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
              <p className="text-body text-gray-500">Clients à relancer</p>
              <strong className="mt-1 block text-section tabular-nums text-brand-800 dark:text-white">
                {metrics.inactiveCustomers.toLocaleString("fr-FR")}
              </strong>
              <p className="mt-1 text-body text-gray-500">
                {metrics.inactiveCustomers > 0
                  ? "n'ont encore rien acheté : proposez-leur une promotion"
                  : "tous vos clients ont déjà acheté"}
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 p-4 sm:col-span-2 dark:border-gray-800">
              <p className="text-body text-gray-500">Ventes cumulées aux clients</p>
              <strong className="mt-1 block text-section tabular-nums text-brand-800 dark:text-white">
                <MoneyTotals lines={metrics.revenue} />
              </strong>
              <p className="mt-1 text-body text-gray-500">
                sur {metrics.orders.toLocaleString("fr-FR")} commande(s)
              </p>
            </div>
          </div>
        }
        toolbar={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <form className="w-full sm:w-auto sm:flex-1">
              <Input name="search" ariaLabel="Rechercher une promotion" placeholder="Rechercher une promotion…" />
            </form>
            <button
              onClick={openCreate}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-body font-medium text-white hover:bg-brand-600 sm:w-auto"
            >
              <PlusIcon />
              Nouvelle promotion
            </button>
          </div>
        }
        content={
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {initialData.items.map((item) => (
              <article
                key={item.id}
                className="flex flex-col rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]"
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 break-words">
                    <p className="text-body font-semibold text-brand-500">
                      {item.code}
                    </p>
                    <h3 className="mt-0.5 font-semibold text-gray-900 dark:text-white">
                      {item.designation}
                    </h3>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-body font-medium ${
                      item.status === "ACTIVE"
                        ? "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-400"
                        : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                    }`}
                  >
                    {item.status === "ACTIVE" ? "Active" : "Inactive"}
                  </span>
                </div>

                {/* Description */}
                {item.description && (
                  <p className="mt-3 line-clamp-2 text-body text-gray-500">
                    {item.description}
                  </p>
                )}

                {/* Stats row */}
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="rounded-lg bg-brand-50 p-2.5 text-center dark:bg-brand-500/10">
                    <strong className="block text-value font-bold tabular-nums text-brand-600 dark:text-brand-400">
                      {item.reduction}%
                    </strong>
                    <small className="text-body text-gray-500">Réduction</small>
                  </div>
                  <div className="rounded-lg bg-gray-50 p-2.5 text-center dark:bg-gray-800">
                    <strong className="block text-value font-bold tabular-nums text-gray-700 dark:text-gray-200">
                      {item.commandes}
                    </strong>
                    <small className="text-body text-gray-500">Produits achetés (seuil)</small>
                  </div>
                  <div className="rounded-lg bg-success-50 p-2.5 text-center dark:bg-success-500/10">
                    <strong className="block text-value font-bold tabular-nums text-success-600 dark:text-success-400">
                      {item.credits ?? 0}
                    </strong>
                    <small className="text-body text-gray-500">Crédits SMS</small>
                  </div>
                </div>

                {/* Eligible / Used counts if provided */}
                {(item.eligibleCount !== undefined ||
                  item.usedCount !== undefined) && (
                  <div className="mt-3 flex flex-wrap gap-3 border-t border-gray-100 pt-3 dark:border-gray-800">
                    {item.eligibleCount !== undefined && (
                      <span className="text-body text-gray-500">
                        <strong className="text-gray-800 dark:text-white">
                          {item.eligibleCount}
                        </strong>{" "}
                        éligibles
                      </span>
                    )}
                    {item.usedCount !== undefined && (
                      <span className="text-body text-gray-500">
                        <strong className="text-gray-800 dark:text-white">
                          {item.usedCount}
                        </strong>{" "}
                        utilisations
                      </span>
                    )}
                  </div>
                )}

                {/* Actions */}
                <div className="mt-4 flex flex-wrap gap-2 border-t border-gray-100 pt-4 dark:border-gray-800">
                  <Link
                    href={`/clients/${item.code}`}
                    className="inline-flex min-h-11 items-center rounded-lg bg-brand-500 px-4 py-2 text-body font-medium text-white hover:bg-brand-600"
                  >
                    Voir les clients concernés
                  </Link>
                  <button
                    onClick={() => edit(item)}
                    className="min-h-11 rounded-lg border border-gray-300 px-4 py-2 text-body hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
                  >
                    Modifier
                  </button>
                  <button
                    aria-label={`Archiver la promotion ${item.designation}`}
                    onClick={async () => {
                      if (confirm(`Archiver la promotion ${item.designation} ?`)) {
                        await archivePromotion(item.id);
                        router.refresh();
                      }
                    }}
                    className="inline-flex size-11 items-center justify-center rounded-lg border border-gray-300 text-error-500 hover:bg-error-50 dark:border-gray-700 dark:hover:bg-error-500/10"
                  >
                    <TrashBinIcon />
                  </button>
                </div>
              </article>
            ))}
          </div>
        }
        emptyState={
          !initialData.items.length ? (
            <EmptyState
              title="Aucune promotion"
              description="Créez une promotion pour récompenser vos clients selon le nombre de produits qu'ils ont achetés."
              action={{ label: "Nouvelle promotion", onClick: openCreate }}
            />
          ) : undefined
        }
      />

      {/* Drawer création / édition */}
      <Drawer
        loading={loading}
        isOpen={open}
        onClose={() => setOpen(false)}
        title={editingId ? "Modifier la promotion" : "Créer une promotion"}
        description="Le seuil correspond au nombre cumulé de produits achetés par le client."
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="promo-designation">Désignation</Label>
            <Input
              id="promo-designation"
              value={form.designation}
              onChange={(e) => setForm({ ...form, designation: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="promo-code">Code</Label>
            <Input
              id="promo-code"
              disabled={Boolean(editingId)}
              value={form.code}
              onChange={(e) =>
                setForm({ ...form, code: e.target.value.toUpperCase() })
              }
            />
          </div>
          <div>
            <Label htmlFor="promo-description">Description</Label>
            <textarea
              id="promo-description"
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-body dark:border-gray-700 dark:bg-gray-900"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="promo-reduction">Réduction (%)</Label>
              <Input
                id="promo-reduction"
                type="number"
                value={form.reduction}
                onChange={(e) =>
                  setForm({ ...form, reduction: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <Label htmlFor="promo-seuil">Produits achetés minimum</Label>
              <Input
                id="promo-seuil"
                type="number"
                value={form.commandes}
                onChange={(e) =>
                  setForm({ ...form, commandes: Number(e.target.value) })
                }
              />
            </div>
          </div>
          {editingId && (
            <select
              aria-label="Statut de la promotion"
              value={form.status}
              onChange={(e) =>
                setForm({
                  ...form,
                  status: e.target.value as typeof emptyForm.status,
                })
              }
              className="h-11 w-full rounded-lg border px-3 dark:border-gray-700 dark:bg-gray-900"
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          )}
          {message && <p className="text-body text-error-500" role="alert">{message}</p>}
          <button
            disabled={loading}
            onClick={submit}
            className="min-h-11 rounded-lg bg-brand-500 px-4 py-2.5 text-body font-medium text-white disabled:opacity-50 hover:bg-brand-600"
          >
            {loading ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </Drawer>
    </>
  );
}
