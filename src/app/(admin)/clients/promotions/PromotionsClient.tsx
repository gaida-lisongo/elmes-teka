"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";

import { archivePromotion, createPromotion, updatePromotion } from "@/actions/promotions.actions";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import ActionMenu from "@/components/console/ActionMenu";
import StatCard from "@/components/console/StatCard";
import { Empty, PageHeader, Panel, ProgressLine, StatusPill, cx, list, pillButton, searchInput } from "@/components/console/ui";
import { Drawer } from "@/components/ui/drawer";
import { CheckCircleIcon, EnvelopeIcon, PlusIcon, ShootingStarIcon, UserIcon } from "@/icons";
import type { ClientsInsights } from "@/lib/tenant/clients-insights";
import type { PromotionRecommendation, RecommendResult } from "@/lib/promotions/recommend";
import ConfirmActionDrawer from "../ConfirmActionDrawer";
import RecommendationsPanel from "./RecommendationsPanel";
import { Pager, SearchIcon, plural } from "../list-controls";

const emptyForm = {
  designation: "",
  description: "",
  code: "",
  reduction: 0,
  commandes: 1,
  currency: "USD" as "USD" | "CDF",
  status: "ACTIVE" as "ACTIVE" | "INACTIVE",
};

interface PromotionItem {
  id: string;
  designation: string;
  description: string;
  code: string;
  reduction: number;
  commandes: number;
  currency?: "USD" | "CDF";
  credits: number;
  status: string;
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
  total: number;
  page: number;
  totalPages: number;
}

const STEPS = [
  { label: "Présentation", hint: "Le nom, le code que le client présente et ce que la promotion offre." },
  { label: "Règle", hint: "La réduction accordée et le nombre de produits à avoir achetés pour en profiter." },
];

export default function PromotionsClient({ initialData, insights, recommendations, search, openNew }: { initialData: InitialData; insights: ClientsInsights; recommendations: RecommendResult[]; search: string; openNew: boolean }) {
  const router = useRouter();
  const urlParams = useSearchParams();
  const [pendingNav, startTransition] = useTransition();
  const [query, setQuery] = useState(search);

  // Drawer création / édition (2 étapes) ; ouvert d'emblée depuis « Lancer une promotion » de la page Clients
  const [open, setOpen] = useState(openNew);
  const [step, setStep] = useState(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  // Recommandation en cours de préparation : le tenant relit, valide, puis choisit lui-même qui reçoit le SMS.
  const [prepared, setPrepared] = useState<PromotionRecommendation | null>(null);
  const [form, setForm] = useState<typeof emptyForm>(emptyForm);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Archivage (confirmation dans un Drawer)
  const [archiveTarget, setArchiveTarget] = useState<PromotionItem | null>(null);
  const [archiveError, setArchiveError] = useState("");
  const [archiving, setArchiving] = useState(false);
  const [notice, setNotice] = useState("");

  const navigate = (page: number, q: string) => {
    const params = new URLSearchParams(urlParams.toString());
    params.delete("nouvelle");
    if (q) params.set("search", q);
    else params.delete("search");
    if (page > 1) params.set("page", String(page));
    else params.delete("page");
    startTransition(() => router.push(`/clients/promotions${params.size ? `?${params.toString()}` : ""}`, { scroll: false }));
  };

  const edit = (item: PromotionItem) => {
    setEditingId(item.id);
    setPrepared(null);
    setForm({
      designation: item.designation,
      description: item.description,
      code: item.code,
      reduction: item.reduction,
      commandes: item.commandes,
      currency: item.currency ?? "USD",
      status: item.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
    });
    setStep(1);
    setMessage("");
    setOpen(true);
  };

  const prepare = (reco: PromotionRecommendation) => {
    setEditingId(null);
    setPrepared(reco);
    setForm({ ...emptyForm, ...reco.draft, status: "ACTIVE" });
    setStep(1);
    setMessage("");
    setOpen(true);
  };

  const openCreate = () => {
    setEditingId(null);
    setPrepared(null);
    setForm(emptyForm);
    setStep(1);
    setMessage("");
    setOpen(true);
  };

  const nextStep = () => {
    if (!form.designation.trim() || !form.code.trim() || !form.description.trim()) {
      setMessage("Renseignez la désignation, le code et la description pour continuer.");
      return;
    }
    setMessage("");
    setStep(2);
  };

  const submit = async () => {
    if (!Number.isFinite(form.reduction) || form.reduction < 0 || form.reduction > 100) return setMessage("La réduction doit être comprise entre 0 et 100 %.");
    if (!Number.isInteger(form.commandes) || form.commandes < 1) return setMessage("Le nombre de ventes minimum doit être un entier d'au moins 1.");
    setLoading(true);
    setMessage("");
    const result = editingId ? await updatePromotion(editingId, form) : await createPromotion(form);
    setLoading(false);
    setMessage(result.message);
    if (result.success) {
      setOpen(false);
      setNotice(result.message);
      const code = "data" in result && result.data && "code" in result.data ? result.data.code : null;
      if (prepared && !editingId && code) {
        // Audience présélectionnée (50 au plus, limite d'envoi) ; l'envoi des SMS reste une action du tenant.
        const ids = prepared.audience.clients.slice(0, 50).map((c) => c.id).join(",");
        setPrepared(null);
        router.push(`/clients/promotions/${encodeURIComponent(code)}?cible=${ids}`);
        return;
      }
      router.refresh();
    }
  };

  const confirmArchive = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    setArchiveError("");
    const result = await archivePromotion(archiveTarget.id);
    setArchiving(false);
    if (!result.success) return setArchiveError(result.message);
    setArchiveTarget(null);
    setNotice(result.message);
    router.refresh();
  };

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    navigate(1, query.trim());
  };

  const { metrics } = initialData;

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        crumbs={[{ label: "Tableau de bord", href: "/dashboard" }, { label: "Clients", href: "/clients" }, { label: "Promotions" }]}
        title="Promotions"
        subtitle="Récompensez vos clients selon le nombre de ventes qu'ils ont déjà faites avec vous."
        actions={
          <button type="button" onClick={openCreate} className={pillButton.primary}>
            <span className={pillButton.primaryIcon}>
              <PlusIcon aria-hidden="true" />
            </span>
            Nouvelle promotion
          </button>
        }
      />

      {notice && (
        <p role="status" className="platform-rise rounded-[20px] bg-success-50 px-4 py-3 text-sm text-success-700 dark:bg-success-500/10 dark:text-success-400">
          {notice}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={1} icon={<ShootingStarIcon />} label="Promotions actives" value={insights.activePromotions.toLocaleString("fr-FR")} hint={`${initialData.total} ${plural(initialData.total, "promotion", "promotions")} au total`} />
        <StatCard index={2} icon={<EnvelopeIcon />} label="Crédits SMS restants" value={insights.smsCredits.toLocaleString("fr-FR")} hint="Toutes promotions, 1 crédit par client" />
        <StatCard index={3} icon={<CheckCircleIcon />} iconColor="success" label="SMS confirmés" value={insights.smsSent.toLocaleString("fr-FR")} hint="Promotions envoyées aux clients" />
        <StatCard index={4} icon={<UserIcon />} iconColor="warning" label="Clients à relancer" value={metrics.inactiveCustomers.toLocaleString("fr-FR")} hint={metrics.inactiveCustomers > 0 ? "Encore aucun achat" : "Tous ont déjà acheté"} href="/clients" />
      </div>

      <RecommendationsPanel results={recommendations} onPrepare={prepare} />

      <Panel
        index={6}
        title="Promotions"
        subtitle={`${initialData.total} ${plural(initialData.total, "promotion", "promotions")}${search ? " correspondant à la recherche" : ""}`}
      >
        <form onSubmit={submitSearch} role="search" className="relative mb-5 max-w-md">
          <label htmlFor="promotions-recherche" className="sr-only">
            Rechercher une promotion
          </label>
          <SearchIcon />
          <input id="promotions-recherche" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nom ou code de la promotion" className={searchInput} />
        </form>

        {initialData.items.length === 0 ? (
          <Empty
            icon={<ShootingStarIcon />}
            title={search ? "Aucune promotion ne correspond" : "Aucune promotion"}
            hint={search ? "Essayez un autre nom ou un autre code." : "Créez une promotion pour récompenser vos clients selon le nombre de ventes déjà faites."}
            action={
              search ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    navigate(1, "");
                  }}
                  className="text-sm text-brand-600 hover:underline dark:text-brand-300"
                >
                  Effacer la recherche
                </button>
              ) : (
                <button type="button" onClick={openCreate} className={cx(pillButton.primary, "pl-5")}>
                  Nouvelle promotion
                </button>
              )
            }
          />
        ) : (
          <ul className={cx(list.grid, pendingNav && "opacity-60")}>
            {initialData.items.map((item) => (
              <li key={item.id} className={cx(list.card, "hover:z-20 focus-within:z-20")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-400/15 dark:text-brand-300 [&_svg]:h-5 [&_svg]:w-5">
                      <ShootingStarIcon />
                    </span>
                    <div className="min-w-0">
                      <Link href={`/clients/promotions/${encodeURIComponent(item.code)}`} className={cx(list.title, list.stretched, "block")}>
                        {item.designation}
                      </Link>
                      <p className={cx(list.sub, "font-mono")}>{item.code}</p>
                    </div>
                  </div>
                  <div className="relative z-10 -mr-1 -mt-1">
                    <ActionMenu
                      label={`Actions pour la promotion ${item.designation}`}
                      items={[
                        { label: "Voir les clients concernés", href: `/clients/promotions/${encodeURIComponent(item.code)}` },
                        { label: "Modifier", onClick: () => edit(item) },
                        {
                          label: "Archiver",
                          danger: true,
                          onClick: () => {
                            setArchiveError("");
                            setArchiveTarget(item);
                          },
                        },
                      ]}
                    />
                  </div>
                </div>
                {item.description && <p className="mt-3 line-clamp-2 text-sm text-gray-500 dark:text-gray-400">{item.description}</p>}
                <div className="mt-4 flex items-end justify-between gap-3">
                  <div>
                    <p className={list.amount}>−{item.reduction}%</p>
                    <p className={cx(list.meta, "mt-1.5")}>
                      Dès {item.commandes} {plural(item.commandes, "vente", "ventes")} en {item.currency ?? "USD"}
                    </p>
                  </div>
                  <StatusPill tone={item.status === "ACTIVE" ? "success" : "neutral"}>{item.status === "ACTIVE" ? "Active" : "Inactive"}</StatusPill>
                </div>
                <p className={cx(list.meta, "mt-3")}>
                  {(item.credits ?? 0).toLocaleString("fr-FR")} {plural(item.credits ?? 0, "crédit SMS", "crédits SMS")}
                </p>
              </li>
            ))}
          </ul>
        )}

        <Pager page={initialData.page} totalPages={initialData.totalPages} disabled={pendingNav} onPage={(p) => navigate(p, search)} />
      </Panel>

      {/* Drawer création / édition, en deux étapes */}
      <Drawer
        loading={loading}
        isOpen={open}
        onClose={() => setOpen(false)}
        title={editingId ? "Modifier la promotion" : "Créer une promotion"}
        description="Le seuil correspond au nombre de ventes du client, dans la devise de la promotion."
      >
        <div className="mb-6">
          <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
            <span>
              Étape {step} sur {STEPS.length}
            </span>
            <span className="num">{Math.round((step / STEPS.length) * 100)}%</span>
          </div>
          <div className="mt-2">
            <ProgressLine percent={(step / STEPS.length) * 100} />
          </div>
          <h3 className="mt-4 text-[17px] font-normal text-gray-900 dark:text-white">{STEPS[step - 1].label}</h3>
          <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{STEPS[step - 1].hint}</p>
        </div>

        {step === 1 ? (
          <div className="space-y-4">
            <div>
              <Label htmlFor="promo-designation">Désignation *</Label>
              <Input id="promo-designation" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="Ex. Fidélité 10 achats" />
            </div>
            <div>
              <Label htmlFor="promo-code">Code *</Label>
              <Input id="promo-code" disabled={Boolean(editingId)} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="Ex. FIDELE10" />
              {editingId && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Le code ne peut plus être changé après la création.</p>}
            </div>
            <div>
              <Label htmlFor="promo-description">Description *</Label>
              <textarea
                id="promo-description"
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 outline-none focus:border-brand-400 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              />
            </div>
            {message && (
              <p className="text-sm text-error-500" role="alert">
                {message}
              </p>
            )}
            <div className="flex justify-end">
              <button type="button" onClick={nextStep} className={cx(pillButton.primary, "pl-5")}>
                Continuer
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="promo-reduction">Réduction (%)</Label>
                <Input id="promo-reduction" type="number" min="0" max="100" value={form.reduction} onChange={(e) => setForm({ ...form, reduction: Number(e.target.value) })} />
              </div>
              <div>
                <Label htmlFor="promo-seuil">Ventes minimum</Label>
                <Input id="promo-seuil" type="number" min="1" value={form.commandes} onChange={(e) => setForm({ ...form, commandes: Number(e.target.value) })} />
              </div>
            </div>
            <div>
              <Label htmlFor="promo-currency">Devise de la promotion</Label>
              <select
                id="promo-currency"
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value as typeof emptyForm.currency })}
                className="h-11 w-full rounded-full border border-gray-200 bg-white px-4 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              >
                <option value="USD">USD</option>
                <option value="CDF">CDF</option>
              </select>
            </div>
            {prepared && !editingId && (
              <div className="rounded-[20px] bg-brand-25 p-4 text-sm text-gray-600 dark:bg-white/[0.04] dark:text-gray-300">
                <p className="text-gray-900 dark:text-white">Audience prévue : {prepared.audience.count} {plural(prepared.audience.count, "client", "clients")}</p>
                <p className="mt-1">{prepared.audience.clients.slice(0, 5).map((c) => c.name).join(", ")}{prepared.audience.count > 5 ? "…" : ""}</p>
                <p className="mt-1">Après l&apos;enregistrement, ils seront présélectionnés ; vous gardez la main sur l&apos;envoi des SMS.</p>
              </div>
            )}
            {editingId && (
              <div>
                <Label htmlFor="promo-status">Statut</Label>
                <select
                  id="promo-status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as typeof emptyForm.status })}
                  className="h-11 w-full rounded-full border border-gray-200 bg-white px-4 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>
            )}
            <div className="rounded-[20px] bg-brand-25 p-4 text-sm text-gray-600 dark:bg-white/[0.04] dark:text-gray-300">
              <p className="text-gray-900 dark:text-white">{form.designation || "Promotion"}</p>
              <p className="mt-1">
                <span className="font-mono">{form.code}</span> · −{form.reduction}% dès {form.commandes} {plural(form.commandes, "vente", "ventes")} en {form.currency}
              </p>
            </div>
            {message && (
              <p className="text-sm text-error-500" role="alert">
                {message}
              </p>
            )}
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setMessage("");
                  setStep(1);
                }}
                className={pillButton.ghost}
              >
                Retour
              </button>
              <button type="button" disabled={loading} onClick={submit} className={cx(pillButton.primary, "pl-5")}>
                {loading ? "Enregistrement…" : "Enregistrer"}
              </button>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmActionDrawer
        isOpen={archiveTarget !== null}
        title="Archiver la promotion"
        description={archiveTarget ? `La promotion ${archiveTarget.designation} sera archivée et retirée de tous les clients qui en bénéficient. Cette action ne peut pas être annulée.` : ""}
        confirmLabel="Archiver"
        pendingLabel="Archivage…"
        error={archiveError}
        loading={archiving}
        onCancel={() => setArchiveTarget(null)}
        onConfirm={confirmArchive}
      />
    </div>
  );
}
