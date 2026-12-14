"use client";

import { useState, useCallback } from "react";
import ResourcePageShell from "@/components/common/ResourcePageShell";
import { Drawer } from "@/components/ui/drawer";
import { Modal } from "@/components/ui/modal";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import CustomerSearch, {
  type CustomerResult,
} from "@/components/auth/CustomerSearch";
import ProductSearch, {
  type ProductResult,
} from "@/components/auth/ProductSearch";
import {
  createSale,
  cancelSale,
  listSales,
} from "@/actions/workspace.actions";
import { getInvoiceData, type InvoiceData } from "@/actions/invoice.actions";
import Money from "@/components/common/Money";
import EmptyState from "@/components/common/EmptyState";
import { MoneyTotals } from "@/components/common/ArgentSummary";
import { useCurrency } from "@/context/CurrencyContext";
import {
  CURRENCIES,
  formCurrency,
  formatMoneyText,
  isCurrency,
  type Currency,
} from "@/lib/utils/money";
import {
  PlusIcon,
  TrashBinIcon,
  DownloadIcon,
  CheckCircleIcon,
  CloseLineIcon,
  UserIcon,
  DollarLineIcon,
} from "@/icons";

/* ------------------------------------------------------------------ */
/*  Types                                                             */
/* ------------------------------------------------------------------ */
interface SaleItem {
  id: string;
  reference: string;
  customerName: string;
  phone: string;
  totalAmount: number;
  currency: string;
  status: string;
  cancellationStatus: "PENDING" | "APPROVED" | "REJECTED" | null;
  cancellationReason: string;
  productCount: number;
  createdAt: string;
}

interface SalesData {
  summary: {
    confirmedCount: number;
    cancelledCount: number;
    byCurrency: Array<{ currency: string; count: number; amount: number }>;
  };
  items: SaleItem[];
  total: number;
  page: number;
  totalPages: number;
}

interface Props {
  slug: string;
  header: any;
  initialSales: SalesData | null;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */
const STATUS_LABELS: Record<string, string> = {
  CONFIRMED: "Confirmée",
  CANCELLED: "Annulée",
  PENDING: "En attente",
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

function StepIndicator({ step }: { step: number }) {
  const steps = ["Client", "Produits", "Validation"];
  return (
    <div className="mb-6 flex items-center gap-2">
      {steps.map((label, i) => (
        <div key={label} className="flex items-center gap-2">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-full text-body font-bold ${
              i + 1 <= step
                ? "bg-brand-500 text-white"
                : "bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400"
            }`}
          >
            {i + 1 < step ? (
              <CheckCircleIcon className="h-4 w-4" />
            ) : (
              i + 1
            )}
          </div>
          <span
            className={`text-body font-medium ${
              i + 1 <= step
                ? "text-gray-800 dark:text-white/90"
                : "text-gray-400"
            }`}
          >
            {label}
          </span>
          {i < steps.length - 1 && (
            <div
              className={`h-px w-6 ${
                i + 1 < step
                  ? "bg-brand-500"
                  : "bg-gray-200 dark:bg-gray-700"
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main component                                                    */
/* ------------------------------------------------------------------ */
export default function SalesClient({
  slug,
  header,
  initialSales,
}: Props) {

  const { preference } = useCurrency();

  // Data (la page serveur relit le cookie de devise après router.refresh())
  const [data, setData] = useState<SalesData | null>(initialSales);
  const [seen, setSeen] = useState(initialSales);
  if (seen !== initialSales) {
    setSeen(initialSales);
    setData(initialSales);
  }

  // Devise de la vente : présélectionnée selon la préférence, modifiable par vente
  const [saleCurrency, setSaleCurrency] = useState<Currency>(
    formCurrency(preference),
  );

  // Drawer
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);

  // Customer
  const [customer, setCustomer] = useState<CustomerResult | null>(null);

  // Lines
  const [lines, setLines] = useState<
    Array<{
      productId: string;
      designation: string;
      code: string;
      quantity: number;
      max: number;
      price: number;
      currency: string;
    }>
  >([]);

  // Demande d'annulation (validée par le patron)
  const [cancelTarget, setCancelTarget] = useState<SaleItem | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelError, setCancelError] = useState("");
  const [cancelLoading, setCancelLoading] = useState(false);
  const [notice, setNotice] = useState("");

  // State
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Invoice
  const [downloadingInvoice, setDownloadingInvoice] = useState<string | null>(
    null,
  );

  /* ---- refresh data ---- */
  const refreshData = useCallback(async () => {
    const r = await listSales(slug, 1, "", "");
    if (r.success) setData(r.data);
  }, [slug]);

  /* ---- actions ---- */
  const addProduct = useCallback(
    (p: ProductResult) => {
      const price = p.price?.find((x) => x.currency === saleCurrency);
      if (!price || p.quantity < 1) return;
      setLines((prev) =>
        prev.some((l) => l.productId === p.id)
          ? prev
          : [
              ...prev,
              {
                productId: p.id,
                designation: p.designation,
                code: p.code,
                quantity: 1,
                max: p.quantity,
                price: price.amount,
                currency: price.currency,
              },
            ],
      );
    },
    [saleCurrency],
  );

  const changeSaleCurrency = (c: Currency) => {
    if (c === saleCurrency) return;
    setSaleCurrency(c);
    // Les prix sont propres à chaque devise : le panier repart de zéro, sans conversion.
    setLines([]);
    setMessage("");
  };

  const updateQty = useCallback((index: number, qty: number) => {
    setLines((prev) =>
      prev.map((l, i) =>
        i === index ? { ...l, quantity: Math.max(1, Math.min(qty, l.max)) } : l,
      ),
    );
  }, []);

  const removeLine = useCallback((index: number) => {
    setLines((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const submit = async () => {
    if (!customer) return;
    setLoading(true);
    const r = await createSale(slug, {
      customerId: customer.id,
      currency: saleCurrency,
      lines: lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
    });
    setLoading(false);
    setMessage(r.message);
    if (r.success) {
      setOpen(false);
      refreshData();
    }
  };

  const openCancel = (sale: SaleItem) => {
    setCancelReason("");
    setCancelError("");
    setCancelTarget(sale);
  };

  const submitCancel = async () => {
    if (!cancelTarget) return;
    setCancelLoading(true);
    const r = await cancelSale(slug, cancelTarget.id, cancelReason);
    setCancelLoading(false);
    if (!r.success) return setCancelError(r.message);
    setCancelTarget(null);
    setNotice(r.message);
    refreshData();
  };

  const handleDownloadInvoice = async (saleId: string) => {
    setDownloadingInvoice(saleId);
    const r = await getInvoiceData(saleId);
    setDownloadingInvoice(null);
    if (!r.success || !r.data) return;

    const d = r.data;
    // Devise d'origine de chaque ligne, aucune conversion.
    const money = (amount: number, currency: string): string =>
      isCurrency(currency)
        ? formatMoneyText({ amount, currency })
        : String(amount);
    const currencyName =
      d.currency === "USD"
        ? "Dollars américains (USD)"
        : "Francs congolais (CDF)";

    const linesHtml = d.lines
      .map(
        (l) => `
        <tr>
          <td>${l.designation}${l.code ? ` <span class="code">(${l.code})</span>` : ""}</td>
          <td class="center">${l.qte}</td>
          <td class="right">${money(l.unitPrice, l.currency)}</td>
          <td class="center">${l.reduction}%</td>
          <td class="right">${money(l.total, l.currency)}</td>
        </tr>`,
      )
      .join("");

    const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Facture ${d.reference}</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; color: #374151; background: #f9fafb; padding: 40px; }
  .invoice { max-width: 800px; margin: 0 auto; background: #fff; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,.08); overflow: hidden; }
  .header { background: #f3f4f6; padding: 28px 32px; border-bottom: 1px solid #e5e7eb; }
  .header h1 { font-size: 22px; font-weight: 700; color: #111827; }
  .header .ref { font-size: 14px; color: #6b7280; margin-top: 4px; }
  .info { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; padding: 24px 32px; border-bottom: 1px solid #f3f4f6; }
  .info h3 { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: #9ca3af; margin-bottom: 6px; }
  .info p { font-size: 13px; color: #4b5563; line-height: 1.5; }
  table { width: 100%; border-collapse: collapse; }
  thead th { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: #9ca3af; padding: 12px 32px; text-align: left; border-bottom: 1px solid #e5e7eb; background: #fafafa; }
  thead th.center, thead th.right { text-align: center; }
  thead th.right { text-align: right; }
  tbody td { padding: 12px 32px; font-size: 13px; color: #374151; border-bottom: 1px solid #f3f4f6; }
  tbody td.center { text-align: center; }
  tbody td.right { text-align: right; }
  .code { color: #9ca3af; font-size: 12px; }
  .totals { padding: 20px 32px; }
  .totals .row { display: flex; justify-content: flex-end; align-items: center; gap: 12px; padding: 4px 0; font-size: 13px; color: #6b7280; }
  .totals .row.total { font-size: 16px; font-weight: 700; color: #111827; border-top: 1px solid #e5e7eb; margin-top: 8px; padding-top: 12px; }
  .totals .row.total .val { font-size: 18px; }
  .footer { background: #f9fafb; padding: 20px 32px; text-align: center; border-top: 1px solid #e5e7eb; }
  .footer p { font-size: 12px; color: #9ca3af; }
  .footer .brand { font-weight: 600; color: #6b7280; }
  @media print {
    body { background: #fff; padding: 0; }
    .invoice { box-shadow: none; border-radius: 0; }
  }
</style>
</head>
<body>
<div class="invoice">
  <div class="header">
    <h1>${d.tenantName}</h1>
    <p class="ref">Facture ${d.reference} — ${new Date(d.createdAt).toLocaleDateString("fr-FR")}</p>
  </div>
  <div class="info">
    <div>
      <h3>Boutique</h3>
      <p>${d.storeName}<br>Exercice ${d.anneeSlug}</p>
    </div>
    <div>
      <h3>Client</h3>
      <p>${d.customerName}<br>${d.customerPhone}</p>
    </div>
    <div>
      <h3>Vendeur</h3>
      <p>${d.salerPseudo} (${d.salerMatricule})</p>
    </div>
    <div>
      <h3>Devise</h3>
      <p>Tous les montants en ${currencyName}</p>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Produit</th>
        <th class="center">Qté</th>
        <th class="right">Prix unitaire</th>
        <th class="center">Réduc.</th>
        <th class="right">Total</th>
      </tr>
    </thead>
    <tbody>
      ${linesHtml}
    </tbody>
  </table>
  <div class="totals">
    <div class="row"><span>Sous-total</span><span class="val">${money(d.subtotal, d.currency)}</span></div>
    <div class="row"><span>Réduction</span><span class="val">−${money(d.discountAmount, d.currency)}</span></div>
    <div class="row total"><span>Total</span><span class="val">${money(d.totalAmount, d.currency)}</span></div>
  </div>
  <div class="footer">
    <p>Facture générée par <span class="brand">ELMES-TEKA</span></p>
  </div>
</div>
<script>window.print();</script>
</body>
</html>`;

    const popup = window.open("", "_blank", "width=900,height=700");
    if (popup) {
      popup.document.write(html);
      popup.document.close();
    }
  };

  const resetDrawer = () => {
    setSaleCurrency(formCurrency(preference));
    setStep(1);
    setCustomer(null);
    setLines([]);
    setMessage("");
  };

  /* ---- computed ---- */
  const items: SaleItem[] = data?.items ?? [];

  // Synthèse calculée côté serveur sur la monnaie de travail : un total par devise.
  const summary = data?.summary;
  const revenueLines = (summary?.byCurrency ?? []).map((x) => ({
    amount: x.amount,
    currency: x.currency,
  }));
  const basketLines = (summary?.byCurrency ?? [])
    .filter((x) => x.count > 0)
    .map((x) => ({
      amount: Math.round(x.amount / x.count),
      currency: x.currency,
    }));

  const linesTotal = lines.reduce((s, l) => s + l.quantity * l.price, 0);

  /* ---- render ---- */
  return (
    <>
      <ResourcePageShell
        title="Ventes"
        description={`${header.store.designation} — Exercice ${header.annee.slug}`}
        metrics={
          <div className="space-y-3">
            {notice && (
              <p className="rounded-lg bg-success-50 px-3 py-2 text-sm text-success-700 dark:bg-success-500/10 dark:text-success-400">
                {notice}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Metric
                label="Ventes confirmées"
                value={summary?.confirmedCount ?? 0}
              />
              <Metric
                label="Ventes annulées"
                value={summary?.cancelledCount ?? 0}
              />
              <Metric
                label="Chiffre d'affaires"
                value={<MoneyTotals lines={revenueLines} emptyLabel="Aucune vente" />}
              />
              <Metric
                label="Panier moyen"
                value={<MoneyTotals lines={basketLines} emptyLabel="Aucune vente" />}
              />
            </div>
          </div>
        }
        toolbar={
          <button
            onClick={() => {
              resetDrawer();
              setOpen(true);
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-600"
          >
            <PlusIcon className="h-4 w-4" />
            Nouvelle vente
          </button>
        }
        content={
          items.length > 0 ? (
            <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((x) => {
                const isCancelled = x.status === "CANCELLED";
                return (
                  <div
                    key={x.id}
                    className={`relative overflow-hidden rounded-xl border bg-white p-5 transition-shadow hover:shadow-md dark:bg-gray-900 ${
                      isCancelled
                        ? "border-error-200 dark:border-error-800"
                        : "border-gray-200 dark:border-gray-700"
                    }`}
                  >
                    {/* Status badge */}
                    <div className="mb-3 flex items-center justify-between">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-body font-medium ${
                          isCancelled
                            ? "bg-error-50 text-error-600 dark:bg-error-500/10 dark:text-error-400"
                            : "bg-success-50 text-success-600 dark:bg-success-500/10 dark:text-success-400"
                        }`}
                      >
                        {STATUS_LABELS[x.status] ?? x.status}
                      </span>
                      <span className="text-body text-gray-500">
                        {formatDate(x.createdAt)}
                      </span>
                    </div>

                    {/* Reference */}
                    <h4 className="text-sm font-bold text-gray-800 dark:text-white/90">
                      {x.reference}
                    </h4>

                    {/* Customer */}
                    <div className="mt-2 flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                      <UserIcon className="h-3.5 w-3.5" />
                      <span>
                        {x.customerName || "—"}
                        {x.phone ? ` · ${x.phone}` : ""}
                      </span>
                    </div>

                    {/* Amount */}
                    <div className="mt-3 flex items-baseline gap-1">
                      <DollarLineIcon className="h-4 w-4 text-gray-400" />
                      <span className="text-xl font-bold text-gray-800 dark:text-white/90">
                        {isCurrency(x.currency) && (
                          <Money amount={x.totalAmount} currency={x.currency} />
                        )}
                      </span>
                    </div>

                    {/* Product count */}
                    <p className="mt-1 text-body text-gray-500">
                      {x.productCount} article{x.productCount > 1 ? "s" : ""}
                    </p>

                    {/* Actions */}
                    <div className="mt-4 flex items-center gap-3 border-t border-gray-100 pt-3 dark:border-gray-800">
                      {!isCancelled && x.cancellationStatus === "PENDING" && (
                        <span className="text-body font-medium text-warning-600" title={x.cancellationReason}>
                          Annulation demandée
                        </span>
                      )}
                      {!isCancelled && x.cancellationStatus !== "PENDING" && (
                        <button
                          onClick={() => openCancel(x)}
                          className="min-h-11 text-body font-medium text-error-500 transition-colors hover:text-error-600"
                          title={x.cancellationStatus === "REJECTED" ? "Le patron a refusé la dernière demande" : undefined}
                        >
                          {x.cancellationStatus === "REJECTED" ? "Annulation refusée, redemander" : "Demander l'annulation"}
                        </button>
                      )}
                      <button
                        onClick={() => handleDownloadInvoice(x.id)}
                        disabled={downloadingInvoice === x.id}
                        className="ml-auto inline-flex min-h-11 items-center gap-1 text-body font-medium text-brand-500 transition-colors hover:text-brand-600 disabled:opacity-50"
                      >
                        <DownloadIcon className="h-3.5 w-3.5" />
                        {downloadingInvoice === x.id
                          ? "Préparation…"
                          : "Facture"}
                      </button>
                    </div>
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
                  ? "Aucune vente"
                  : `Aucune vente en ${preference}`
              }
              description={
                preference === "ALL"
                  ? "Enregistrez votre première vente pour suivre vos recettes."
                  : `Aucune vente en ${preference} pour cette boutique. Changez de monnaie dans l'en-tête ou enregistrez une vente.`
              }
              action={{
                label: "Nouvelle vente",
                onClick: () => {
                  resetDrawer();
                  setOpen(true);
                },
              }}
            />
          ) : undefined
        }
      />

      {/* ================================================================ */}
      {/*  Drawer — Nouvelle vente                                         */}
      {/* ================================================================ */}
      <Drawer
        loading={loading}
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Nouvelle vente"
        description={`Boutique ${header.store.designation}`}
        size="xl"
      >
        <StepIndicator step={step} />

        {/* ---------- Step 1 : Client ---------- */}
        {step === 1 && (
          <div className="space-y-4">
            <CustomerSearch
              selectedCustomer={customer}
              onSelect={(c) => {
                setCustomer(c);
                setStep(2);
              }}
              onClear={() => setCustomer(null)}
            />
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!customer}
                onClick={() => setStep(2)}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-600 disabled:opacity-50"
              >
                Continuer
              </button>
            </div>
          </div>
        )}

        {/* ---------- Step 2 : Produits ---------- */}
        {step === 2 && (
          <div className="space-y-5">
            {/* Customer recap */}
            {customer && (
              <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-800">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-brand-600 dark:bg-brand-500/20">
                  <UserIcon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                    {customer.name}
                  </p>
                  <p className="text-body text-gray-500">
                    {customer.phone}
                    {customer.email ? ` — ${customer.email}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCustomer(null);
                    setStep(1);
                  }}
                  className="ml-auto min-h-11 px-2 text-body font-medium text-brand-500 hover:text-brand-600"
                >
                  Modifier
                </button>
              </div>
            )}

            {/* Devise de la vente */}
            <div>
              <p id="sale-currency-label" className="mb-1.5 text-body font-medium text-gray-700 dark:text-gray-400">
                Devise de la vente
              </p>
              <div
                role="radiogroup"
                aria-labelledby="sale-currency-label"
                className="flex rounded-lg border border-gray-300 dark:border-gray-700"
              >
                {CURRENCIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={saleCurrency === c}
                    onClick={() => changeSaleCurrency(c)}
                    className={`min-h-11 flex-1 px-4 text-body font-medium first:rounded-l-lg last:rounded-r-lg ${
                      saleCurrency === c
                        ? "bg-brand-500 text-white"
                        : "bg-white text-gray-600 hover:bg-gray-50 dark:bg-gray-900 dark:text-gray-400"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-body text-gray-500">
                Seuls les prix en {saleCurrency} sont utilisés. Changer de
                devise vide le panier.
              </p>
            </div>

            {/* Product search */}
            <ProductSearch
              slug={slug}
              selectedIds={lines.map((l) => l.productId)}
              onAdd={addProduct}
              currency={saleCurrency}
            />

            {/* Selected lines */}
            {lines.length > 0 && (
              <div className="space-y-2">
                <Label>Articles sélectionnés ({lines.length})</Label>
                <div className="divide-y rounded-xl border border-gray-200 dark:divide-gray-700 dark:border-gray-700">
                  {lines.map((l, i) => (
                    <div
                      key={l.productId}
                      className="flex items-center gap-3 px-4 py-3"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                          {l.designation}
                        </p>
                        <p className="text-body text-gray-500">
                          {l.code} — <Money amount={l.price} currency={l.currency as Currency} /> / unité
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          ariaLabel={`Quantité de ${l.designation}`}
                          type="number"
                          min="1"
                          max={String(l.max)}
                          value={l.quantity}
                          onChange={(e) => updateQty(i, Number(e.target.value))}
                          className="w-20 text-center"
                        />
                      </div>
                      <div className="min-w-24 text-right text-sm font-semibold text-gray-800 dark:text-white/90">
                        <Money amount={l.quantity * l.price} currency={l.currency as Currency} />
                      </div>
                      <button
                        type="button"
                        aria-label={`Retirer ${l.designation}`}
                        onClick={() => removeLine(i)}
                        className="ml-1 flex h-11 w-11 items-center justify-center rounded text-gray-400 hover:bg-gray-100 hover:text-error-500 dark:hover:bg-gray-800"
                      >
                        <TrashBinIcon className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Navigation */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-11 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400"
              >
                ← Retour
              </button>
              <button
                type="button"
                disabled={!lines.length}
                onClick={() => setStep(3)}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-600 disabled:opacity-50"
              >
                Voir le résumé
              </button>
            </div>
          </div>
        )}

        {/* ---------- Step 3 : Validation ---------- */}
        {step === 3 && (
          <div className="space-y-5">
            {/* Recap card */}
            <div className="rounded-xl border border-gray-200 dark:border-gray-700">
              {/* Header */}
              <div className="border-b border-gray-100 px-5 py-4 dark:border-gray-700">
                <h4 className="text-sm font-bold text-gray-800 dark:text-white/90">
                  Récapitulatif de la vente
                </h4>
              </div>

              {/* Customer */}
              <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-3 dark:border-gray-700">
                <UserIcon className="h-4 w-4 text-gray-400" />
                <div>
                  <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                    {customer?.name}
                  </p>
                  <p className="text-body text-gray-500">
                    {customer?.phone}
                    {customer?.email ? ` — ${customer.email}` : ""}
                  </p>
                </div>
              </div>

              {/* Lines */}
              <div className="px-5 py-3">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-body text-gray-500">
                      <th className="pb-2 font-medium">Article</th>
                      <th className="pb-2 text-center font-medium">Qté</th>
                      <th className="pb-2 text-right font-medium">P.U.</th>
                      <th className="pb-2 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {lines.map((l) => (
                      <tr key={l.productId}>
                        <td className="py-2">
                          <p className="font-medium text-gray-800 dark:text-white/90">
                            {l.designation}
                          </p>
                          <p className="text-body text-gray-500">{l.code}</p>
                        </td>
                        <td className="py-2 text-center text-gray-600 dark:text-gray-400">
                          {l.quantity}
                        </td>
                        <td className="py-2 text-right text-gray-600 dark:text-gray-400">
                          <Money amount={l.price} currency={l.currency as Currency} />
                        </td>
                        <td className="py-2 text-right font-semibold text-gray-800 dark:text-white/90">
                          <Money amount={l.quantity * l.price} currency={l.currency as Currency} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Total */}
              <div className="border-t border-gray-100 bg-gray-50 px-5 py-4 dark:border-gray-700 dark:bg-gray-800">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                    Total
                  </span>
                  <span className="text-xl font-bold text-gray-800 dark:text-white/90">
                    <Money amount={linesTotal} currency={saleCurrency} />
                  </span>
                </div>
                <p className="mt-1 text-body text-gray-500">
                  Le serveur recalcule le prix final et les promotions
                  applicables, puis met à jour le stock.
                </p>
              </div>
            </div>

            {/* Navigation */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-11 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400"
              >
                ← Modifier les articles
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={submit}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-500 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-600 disabled:opacity-50"
              >
                {loading ? (
                  "Enregistrement…"
                ) : (
                  <>
                    <CheckCircleIcon className="h-4 w-4" />
                    Valider la vente
                  </>
                )}
              </button>
            </div>

            {message && (
              <div className="flex items-center gap-2 rounded-lg border border-error-200 bg-error-50 p-3 text-sm text-error-600 dark:border-error-800 dark:bg-error-500/10 dark:text-error-400">
                <CloseLineIcon className="h-4 w-4 shrink-0" />
                {message}
              </div>
            )}
          </div>
        )}
      </Drawer>

      <Modal isOpen={cancelTarget !== null} onClose={() => setCancelTarget(null)} loading={cancelLoading} className="max-w-md">
        <div className="p-6">
          <h3 className="mb-1 text-lg font-semibold text-gray-800 dark:text-white/90">Demander l&apos;annulation</h3>
          <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
            Vente {cancelTarget?.reference}. Le patron recevra votre demande : la vente reste valable et le stock
            n&apos;est rendu qu&apos;après sa validation.
          </p>
          <Label htmlFor="cancel-reason">Motif *</Label>
          <Input
            id="cancel-reason"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Ex. erreur de quantité, client a rendu l'article"
          />
          {cancelError && <p className="mt-3 text-sm text-error-500">{cancelError}</p>}
          <div className="mt-5 flex justify-end gap-3">
            <button
              onClick={() => setCancelTarget(null)}
              disabled={cancelLoading}
              className="min-h-11 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
            >
              Fermer
            </button>
            <button
              onClick={submitCancel}
              disabled={cancelLoading}
              className="min-h-11 rounded-lg bg-error-500 px-4 py-2 text-sm font-medium text-white hover:bg-error-600 disabled:opacity-50"
            >
              {cancelLoading ? "Envoi…" : "Envoyer au patron"}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
