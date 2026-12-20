"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import {
  adminArchiveStore,
  adminAssignSaler,
  adminCreateSaler,
  adminCreateStore,
  adminDeleteSaler,
  adminGrantAnnee,
  adminResetSalerPassword,
  adminSetSalerStatus,
  adminUpdateProduct,
  adminUpdateStore,
  type TenantActionResponse,
} from "@/actions/platform-tenant.actions";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Select from "@/components/form/Select";
import Alert from "@/components/ui/alert/Alert";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import type { TenantDetail, TenantDetailProduct, TenantDetailSaler, TenantDetailStore } from "@/lib/platform/tenant-detail";
import PaymentActions, { ProviderBadge } from "../../paiements/PaymentActions";

const TABS = [
  { id: "overview", label: "Vue d'ensemble" },
  { id: "stores", label: "Boutiques" },
  { id: "salers", label: "Vendeurs" },
  { id: "products", label: "Produits" },
  { id: "payments", label: "Exercices et paiements" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const STATUS_COLOR = { ACTIVE: "success", SUSPENDED: "error", PENDING: "warning", INACTIVE: "light", ARCHIVED: "light", PENDING_PAYMENT: "warning" } as const;
const STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Actif", SUSPENDED: "Suspendu", PENDING: "En attente", INACTIVE: "Inactif", ARCHIVED: "Archivé", PENDING_PAYMENT: "Paiement en attente",
  CONFIRMED: "Confirmée", PAID: "Payée", DELIVERED: "Livrée", CANCELLED: "Annulée", DRAFT: "Brouillon",
};
const PLAN_COLOR = { STARTER: "light", BUSINESS: "info", PREMIUM: "warning" } as const;

const money = (n: number, c: string) => `${n.toLocaleString("fr-FR")} ${c}`;
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("fr-FR") : "-");

function StatusBadge({ status }: { status: string }) {
  return <Badge color={STATUS_COLOR[status as keyof typeof STATUS_COLOR] ?? "light"} size="sm">{STATUS_LABEL[status] ?? status}</Badge>;
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]">
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      <p className="mt-1.5 text-2xl font-bold text-gray-800 dark:text-white/90">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-5 py-4 dark:border-gray-800">
        <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">{title}</h2>
        {action}
      </div>
      <div className="overflow-x-auto">{children}</div>
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="px-5 py-10 text-center text-sm text-gray-500">{text}</p>;
}

function Th({ cols }: { cols: string[] }) {
  return (
    <TableHeader className="border-b border-gray-100 dark:border-gray-800">
      <TableRow>
        {cols.map((h) => <TableCell key={h} isHeader className="px-4 py-3 text-left text-xs font-medium text-gray-500">{h}</TableCell>)}
      </TableRow>
    </TableHeader>
  );
}

const rowBtn = "rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs text-gray-700 hover:bg-gray-50 focus:outline-hidden focus:ring-2 focus:ring-brand-500 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.03]";
const dangerBtn = "rounded-lg border border-error-200 px-2.5 py-1.5 text-xs text-error-600 hover:bg-error-50 focus:outline-hidden focus:ring-2 focus:ring-error-500 dark:border-error-800 dark:text-error-400";

type Confirm = { title: string; text: string; label: string; danger?: boolean; run: () => Promise<TenantActionResponse<unknown>> };

export default function TenantDetailClient({ tenant }: { tenant: TenantDetail }) {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("overview");
  const [pending, start] = useTransition();
  const [toast, setToast] = useState<{ ok: boolean; msg: string } | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [formError, setFormError] = useState<{ msg: string; errors?: Record<string, string> } | null>(null);
  const [tempPassword, setTempPassword] = useState<{ pseudo: string; password: string } | null>(null);

  const [storeForm, setStoreForm] = useState<{ store: TenantDetailStore | null; designation: string; description: string } | null>(null);
  const [salerForm, setSalerForm] = useState<{ pseudo: string; telephone: string; email: string; password: string; storeId: string } | null>(null);
  const [assign, setAssign] = useState<{ saler: TenantDetailSaler; storeId: string } | null>(null);
  const [productForm, setProductForm] = useState<{ product: TenantDetailProduct; designation: string; categorie: string; status: string } | null>(null);
  const [grant, setGrant] = useState<{ year: string; plan: string; note: string } | null>(null);

  const t = tenant;
  const activeStores = t.stores.filter((s) => s.status !== "ARCHIVED");
  const storeOptions = activeStores.map((s) => ({ value: s.id, label: s.designation }));

  /** Exécute une action serveur ; en cas de succès, rafraîchit les données du serveur et exécute onOk. */
  function act(task: () => Promise<TenantActionResponse<unknown>>, onOk?: (res: TenantActionResponse<unknown>) => void) {
    start(async () => {
      const res = await task();
      if (res.success) {
        setFormError(null);
        setToast({ ok: true, msg: res.message });
        onOk?.(res);
        router.refresh();
      } else {
        setFormError({ msg: res.message, errors: res.errors });
        setToast({ ok: false, msg: res.message });
      }
    });
  }

  const fieldErr = (k: string) => formError?.errors?.[k];
  const closeForms = () => {
    setStoreForm(null); setSalerForm(null); setAssign(null); setProductForm(null); setGrant(null); setConfirm(null); setFormError(null);
  };
  const ask = (c: Confirm) => { setFormError(null); setConfirm(c); };

  return (
    <>
      {/* En-tête */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-gray-800 dark:text-white/90">{t.designation}</h1>
            <p className="mt-0.5 text-sm text-gray-500">{t.nRef} · inscrit le {day(t.createdAt)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={t.status} />
            {t.plan ? <Badge color={PLAN_COLOR[t.plan as keyof typeof PLAN_COLOR] ?? "light"} size="sm">Pack {t.plan}</Badge> : <Badge color="warning" size="sm">Aucun pack payé</Badge>}
            {t.activeAnnee && <Badge color="light" size="sm">Exercice {t.activeAnnee.label}</Badge>}
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          {[["E-mail", t.email], ["Téléphone", t.telephone], ["Matricule du propriétaire", t.matricule]].map(([k, v]) => (
            <div key={k}><dt className="text-xs text-gray-500">{k}</dt><dd className="break-all text-gray-800 dark:text-white/90">{v}</dd></div>
          ))}
        </dl>
      </div>

      {toast && (
        <div role="status" aria-live="polite" className="flex items-start justify-between gap-3">
          <div className="flex-1"><Alert variant={toast.ok ? "success" : "error"} title={toast.ok ? "C'est fait" : "Action impossible"} message={toast.msg} /></div>
          <button type="button" onClick={() => setToast(null)} className="mt-1 text-xs text-gray-500 underline">Masquer</button>
        </div>
      )}

      {/* Onglets */}
      <div role="tablist" aria-label="Sections du compte" className="flex gap-1 overflow-x-auto border-b border-gray-200 dark:border-gray-800">
        {TABS.map((x) => (
          <button
            key={x.id}
            role="tab"
            id={`tab-${x.id}`}
            aria-selected={tab === x.id}
            aria-controls={`panel-${x.id}`}
            type="button"
            onClick={() => setTab(x.id)}
            className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition focus:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 ${tab === x.id ? "border-brand-500 text-brand-600 dark:text-brand-400" : "border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-gray-300"}`}
          >
            {x.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="space-y-6">
        {tab === "overview" && (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Stat label="Boutiques" value={t.stats.stores} />
              <Stat label="Vendeurs" value={t.stats.salers} />
              <Stat label="Produits" value={t.stats.products} />
              <Stat label="Clients" value={t.stats.customers} />
              <Stat label="Exercices" value={t.stats.annees} />
              <Stat label="Unités en stock" value={t.stats.stockUnits.toLocaleString("fr-FR")} hint={t.activeAnnee ? `Exercice ${t.activeAnnee.label}` : "Aucun exercice actif"} />
              <Stat label="Ventes (exercice actif)" value={t.stats.salesCount} />
              <Stat label="Recettes" value={t.stats.revenue.length ? t.stats.revenue.map((r) => money(r.amount, r.currency)).join(" · ") : "0"} />
            </div>
            {!t.plan && <Alert variant="warning" title="Aucun pack payé" message="Ce compte n'a pas d'exercice actif et payé. Consultez l'onglet « Exercices et paiements » pour vérifier ou valider un paiement." />}
            <Panel title="Dernières ventes">
              {t.activity.length === 0 ? <Empty text="Aucune vente enregistrée sur l'exercice actif." /> : (
                <Table>
                  <Th cols={["Référence", "Statut", "Montant", "Date"]} />
                  <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {t.activity.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="px-4 py-3 font-mono text-xs text-gray-600 dark:text-gray-400">{a.reference}</TableCell>
                        <TableCell className="px-4 py-3"><StatusBadge status={a.status} /></TableCell>
                        <TableCell className="whitespace-nowrap px-4 py-3 text-sm">{money(a.total, a.currency)}</TableCell>
                        <TableCell className="whitespace-nowrap px-4 py-3 text-xs text-gray-500">{new Date(a.date).toLocaleString("fr-FR")}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Panel>
          </>
        )}

        {tab === "stores" && (
          <Panel title={`Boutiques (${t.stores.length})`} action={<Button size="sm" onClick={() => { setFormError(null); setStoreForm({ store: null, designation: "", description: "" }); }}>Nouvelle boutique</Button>}>
            {t.stores.length === 0 ? <Empty text="Ce compte n'a encore aucune boutique." /> : (
              <Table>
                <Th cols={["Boutique", "Référence", "Vendeurs", "Statut", "Actions"]} />
                <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {t.stores.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="px-4 py-3"><div className="text-sm font-medium text-gray-800 dark:text-white/90">{s.designation}</div><div className="max-w-xs truncate text-xs text-gray-500">{s.description}</div></TableCell>
                      <TableCell className="px-4 py-3 font-mono text-xs text-gray-500">{s.reference}</TableCell>
                      <TableCell className="px-4 py-3 text-sm">{s.salers}</TableCell>
                      <TableCell className="px-4 py-3"><StatusBadge status={s.status} /></TableCell>
                      <TableCell className="px-4 py-3">
                        {s.status !== "ARCHIVED" && (
                          <div className="flex flex-wrap gap-1.5">
                            <button type="button" className={rowBtn} onClick={() => { setFormError(null); setStoreForm({ store: s, designation: s.designation, description: s.description }); }}>Modifier</button>
                            <button type="button" className={rowBtn} onClick={() => ask({ title: s.status === "ACTIVE" ? "Désactiver la boutique ?" : "Réactiver la boutique ?", text: `${s.designation} sera ${s.status === "ACTIVE" ? "désactivée" : "réactivée"}.`, label: "Confirmer", run: () => adminUpdateStore(t.id, s.id, { status: s.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" }) })}>{s.status === "ACTIVE" ? "Désactiver" : "Réactiver"}</button>
                            <button type="button" className={dangerBtn} onClick={() => ask({ title: "Archiver la boutique ?", text: `${s.designation} sera archivée et libérera sa place dans le pack. Ses ventes passées sont conservées.`, label: "Archiver", danger: true, run: () => adminArchiveStore(t.id, s.id) })}>Archiver</button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Panel>
        )}

        {tab === "salers" && (
          <Panel title={`Vendeurs (${t.salers.length})`} action={<Button size="sm" onClick={() => { setFormError(null); setSalerForm({ pseudo: "", telephone: "", email: "", password: "", storeId: "" }); }}>Nouveau vendeur</Button>}>
            {t.salers.length === 0 ? <Empty text="Aucun vendeur pour ce compte." /> : (
              <Table>
                <Th cols={["Vendeur", "Contact", "Boutique", "Statut", "Actions"]} />
                <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {t.salers.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="px-4 py-3"><div className="text-sm font-medium text-gray-800 dark:text-white/90">{s.pseudo}</div><div className="font-mono text-xs text-gray-500">{s.matricule}</div></TableCell>
                      <TableCell className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400"><div>{s.telephone}</div><div className="break-all">{s.email}</div></TableCell>
                      <TableCell className="px-4 py-3 text-sm">{s.storeName ?? <span className="text-gray-400">Non affecté</span>}</TableCell>
                      <TableCell className="px-4 py-3"><StatusBadge status={s.status} /></TableCell>
                      <TableCell className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <button type="button" className={rowBtn} onClick={() => { setFormError(null); setAssign({ saler: s, storeId: s.storeId ?? "" }); }}>Affecter</button>
                          {s.storeId && <button type="button" className={rowBtn} onClick={() => ask({ title: "Retirer de la boutique ?", text: `${s.pseudo} n'aura plus accès à ${s.storeName}.`, label: "Retirer", run: () => adminAssignSaler(t.id, s.id, null) })}>Retirer</button>}
                          <button type="button" className={rowBtn} onClick={() => ask({ title: s.status === "ACTIVE" ? "Suspendre ce vendeur ?" : "Réactiver ce vendeur ?", text: s.status === "ACTIVE" ? `${s.pseudo} ne pourra plus se connecter.` : `${s.pseudo} pourra de nouveau se connecter.`, label: s.status === "ACTIVE" ? "Suspendre" : "Réactiver", run: () => adminSetSalerStatus(t.id, s.id, s.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE") })}>{s.status === "ACTIVE" ? "Suspendre" : "Réactiver"}</button>
                          <button type="button" className={rowBtn} onClick={() => ask({ title: "Réinitialiser le mot de passe ?", text: `Un mot de passe temporaire sera créé pour ${s.pseudo}. Il ne s'affichera qu'une seule fois.`, label: "Réinitialiser", run: async () => { const r = await adminResetSalerPassword(t.id, s.id); if (r.success && r.data) setTempPassword({ pseudo: s.pseudo, password: r.data.password }); return r; } })}>Mot de passe</button>
                          <button type="button" className={dangerBtn} onClick={() => ask({ title: "Supprimer ce vendeur ?", text: `${s.pseudo} perdra son accès. Ses ventes passées sont conservées.`, label: "Supprimer", danger: true, run: () => adminDeleteSaler(t.id, s.id) })}>Supprimer</button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Panel>
        )}

        {tab === "products" && (
          <Panel title={`Produits (${t.products.length})`}>
            {t.products.length === 0 ? <Empty text="Ce compte n'a encore aucun produit." /> : (
              <Table>
                <Th cols={["Produit", "Catégorie", "Prix", "Statut", "Actions"]} />
                <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {t.products.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="px-4 py-3"><div className="text-sm font-medium text-gray-800 dark:text-white/90">{p.designation}</div><div className="font-mono text-xs text-gray-500">{p.code}</div></TableCell>
                      <TableCell className="px-4 py-3 text-sm">{p.categorie}</TableCell>
                      <TableCell className="whitespace-nowrap px-4 py-3 text-sm">{p.prices.map((x) => money(x.amount, x.currency)).join(" · ")}</TableCell>
                      <TableCell className="px-4 py-3"><StatusBadge status={p.status} /></TableCell>
                      <TableCell className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <button type="button" className={rowBtn} onClick={() => { setFormError(null); setProductForm({ product: p, designation: p.designation, categorie: p.categorie, status: p.status }); }}>Modifier</button>
                          {p.status !== "ARCHIVED" && <button type="button" className={dangerBtn} onClick={() => ask({ title: "Archiver le produit ?", text: `${p.designation} n'apparaîtra plus à la vente.`, label: "Archiver", danger: true, run: () => adminUpdateProduct(t.id, p.id, { status: "ARCHIVED" }) })}>Archiver</button>}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Panel>
        )}

        {tab === "payments" && (
          <>
            <Panel title={`Exercices (${t.annees.length})`} action={<Button size="sm" onClick={() => { setFormError(null); setGrant({ year: String(new Date().getFullYear()), plan: "STARTER", note: "" }); }}>Offrir un exercice</Button>}>
              {t.annees.length === 0 ? <Empty text="Aucun exercice. Ce compte n'a jamais lancé d'abonnement." /> : (
                <Table>
                  <Th cols={["Exercice", "Pack", "Montant", "Paiement", "Commande FlexPay", "Payé le", "Actions"]} />
                  <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {t.annees.map((a) => (
                      <TableRow key={a.id} className="align-top">
                        <TableCell className="px-4 py-3 text-sm">{a.label}{a.isActiveAnnee && <div><Badge color="success" size="sm">Exercice actif</Badge></div>}<div className="text-xs text-gray-400">{STATUS_LABEL[a.status] ?? a.status}</div></TableCell>
                        <TableCell className="px-4 py-3"><Badge color={PLAN_COLOR[a.plan as keyof typeof PLAN_COLOR] ?? "light"} size="sm">{a.plan}</Badge></TableCell>
                        <TableCell className="whitespace-nowrap px-4 py-3 text-sm">{a.amount === 0 && a.providerStatus === "PAID" ? "Offert" : money(a.amount, a.currency)}{a.discount && <div className="text-xs text-gray-400">Réduction {a.discount}</div>}</TableCell>
                        <TableCell className="px-4 py-3"><ProviderBadge status={a.providerStatus} manual={!!a.manual} />{a.manual && <div className="mt-1 max-w-[240px] text-xs text-gray-500">Par {a.manual.by} le {day(a.manual.at)} : {a.manual.note}</div>}{!a.manual && a.message && <div className="mt-1 max-w-[220px] text-xs text-gray-400">{a.message}</div>}</TableCell>
                        <TableCell className="px-4 py-3 font-mono text-xs text-gray-500">{a.orderNumber ?? "-"}</TableCell>
                        <TableCell className="whitespace-nowrap px-4 py-3 text-xs text-gray-500">{day(a.paidAt)}</TableCell>
                        <TableCell className="px-4 py-3"><PaymentActions tenantId={t.id} annee={a} tenantName={t.designation} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Panel>
            <Panel title="Historique des changements de pack">
              {t.annees.every((a) => a.upgrades.length === 0) ? <Empty text="Aucun changement de pack enregistré." /> : (
                <Table>
                  <Th cols={["Exercice", "Changement", "Montant", "Statut", "Commande", "Date"]} />
                  <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {t.annees.flatMap((a) => a.upgrades.map((u) => (
                      <TableRow key={`${a.id}-${u.reference}`}>
                        <TableCell className="px-4 py-3 text-sm">{a.label}</TableCell>
                        <TableCell className="px-4 py-3 text-sm">{u.from ?? "?"} vers {u.target}</TableCell>
                        <TableCell className="px-4 py-3 text-sm">{money(u.amount, "USD")}</TableCell>
                        <TableCell className="px-4 py-3"><ProviderBadge status={u.status} /></TableCell>
                        <TableCell className="px-4 py-3 font-mono text-xs text-gray-500">{u.orderNumber ?? "-"}</TableCell>
                        <TableCell className="px-4 py-3 text-xs text-gray-500">{day(u.createdAt)}</TableCell>
                      </TableRow>
                    )))}
                  </TableBody>
                </Table>
              )}
            </Panel>
          </>
        )}
      </div>

      {/* Confirmation générique */}
      <Modal isOpen={!!confirm} onClose={closeForms} loading={pending} className="max-w-md p-6 sm:p-7">
        <h3 className="pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">{confirm?.title}</h3>
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{confirm?.text}</p>
        {formError && <p role="alert" className="mt-3 text-sm text-error-600">{formError.msg}</p>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" size="sm" onClick={closeForms} disabled={pending}>Annuler</Button>
          <Button size="sm" loading={pending} className={confirm?.danger ? "bg-error-500 hover:bg-error-600" : ""} onClick={() => confirm && act(confirm.run, () => setConfirm(null))}>{confirm?.label}</Button>
        </div>
      </Modal>

      {/* Mot de passe temporaire (affiché une seule fois) */}
      <Modal isOpen={!!tempPassword} onClose={() => setTempPassword(null)} className="max-w-md p-6 sm:p-7">
        <h3 className="pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">Nouveau mot de passe</h3>
        <p className="mt-2 text-sm text-gray-500">Transmettez-le à {tempPassword?.pseudo}. Il ne sera plus affiché après la fermeture de cette fenêtre.</p>
        <p className="mt-4 select-all rounded-lg bg-gray-100 px-4 py-3 text-center font-mono text-base text-gray-800 dark:bg-gray-800 dark:text-white">{tempPassword?.password}</p>
        <div className="mt-6 flex justify-end"><Button size="sm" onClick={() => setTempPassword(null)}>J&apos;ai noté le mot de passe</Button></div>
      </Modal>

      {/* Boutique */}
      <Modal isOpen={!!storeForm} onClose={closeForms} loading={pending} className="max-w-md p-6 sm:p-7">
        <h3 className="pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">{storeForm?.store ? "Modifier la boutique" : "Nouvelle boutique"}</h3>
        {storeForm && (
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); const f = storeForm; act(() => f.store ? adminUpdateStore(t.id, f.store.id, { designation: f.designation, description: f.description }) : adminCreateStore(t.id, { designation: f.designation, description: f.description }), closeForms); }}>
            <div><Label htmlFor="store-name">Désignation</Label><Input id="store-name" value={storeForm.designation} onChange={(e) => setStoreForm({ ...storeForm, designation: e.target.value })} error={!!fieldErr("designation")} hint={fieldErr("designation")} /></div>
            <div><Label htmlFor="store-desc">Description</Label><Input id="store-desc" value={storeForm.description} onChange={(e) => setStoreForm({ ...storeForm, description: e.target.value })} error={!!fieldErr("description")} hint={fieldErr("description")} /></div>
            {formError && !formError.errors && <p role="alert" className="text-sm text-error-600">{formError.msg}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button variant="outline" size="sm" onClick={closeForms} disabled={pending}>Annuler</Button><Button size="sm" type="submit" loading={pending}>Enregistrer</Button></div>
          </form>
        )}
      </Modal>

      {/* Vendeur */}
      <Modal isOpen={!!salerForm} onClose={closeForms} loading={pending} className="max-w-md p-6 sm:p-7">
        <h3 className="pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">Nouveau vendeur</h3>
        {salerForm && (
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); const f = salerForm; act(() => adminCreateSaler(t.id, { ...f, storeId: f.storeId || null }), closeForms); }}>
            <div><Label htmlFor="sal-pseudo">Nom</Label><Input id="sal-pseudo" value={salerForm.pseudo} onChange={(e) => setSalerForm({ ...salerForm, pseudo: e.target.value })} error={!!fieldErr("pseudo")} hint={fieldErr("pseudo")} /></div>
            <div><Label htmlFor="sal-tel">Téléphone</Label><Input id="sal-tel" value={salerForm.telephone} onChange={(e) => setSalerForm({ ...salerForm, telephone: e.target.value })} error={!!fieldErr("telephone")} hint={fieldErr("telephone")} /></div>
            <div><Label htmlFor="sal-mail">E-mail</Label><Input id="sal-mail" type="email" value={salerForm.email} onChange={(e) => setSalerForm({ ...salerForm, email: e.target.value })} error={!!fieldErr("email")} hint={fieldErr("email")} /></div>
            <div><Label htmlFor="sal-pw">Mot de passe initial</Label><Input id="sal-pw" type="password" autoComplete="new-password" value={salerForm.password} onChange={(e) => setSalerForm({ ...salerForm, password: e.target.value })} error={!!fieldErr("password")} hint={fieldErr("password") ?? "8 caractères minimum, avec majuscule, minuscule et chiffre."} /></div>
            <div><Label htmlFor="sal-store">Boutique (facultatif)</Label><Select id="sal-store" options={storeOptions} placeholder="Aucune pour l'instant" onChange={(v) => setSalerForm((f) => (f ? { ...f, storeId: v } : f))} /></div>
            {formError && !formError.errors && <p role="alert" className="text-sm text-error-600">{formError.msg}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button variant="outline" size="sm" onClick={closeForms} disabled={pending}>Annuler</Button><Button size="sm" type="submit" loading={pending}>Créer le vendeur</Button></div>
          </form>
        )}
      </Modal>

      {/* Affectation */}
      <Modal isOpen={!!assign} onClose={closeForms} loading={pending} className="max-w-md p-6 sm:p-7">
        <h3 className="pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">Affecter {assign?.saler.pseudo}</h3>
        {assign && (
          <div className="mt-4 space-y-4">
            {storeOptions.length === 0 ? <p className="text-sm text-gray-500">Créez d&apos;abord une boutique pour ce compte.</p> : (
              <div><Label htmlFor="assign-store">Boutique</Label><Select id="assign-store" options={storeOptions} defaultValue={assign.storeId} placeholder="Choisir une boutique" onChange={(v) => setAssign((a) => (a ? { ...a, storeId: v } : a))} /></div>
            )}
            {formError && <p role="alert" className="text-sm text-error-600">{formError.msg}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button variant="outline" size="sm" onClick={closeForms} disabled={pending}>Annuler</Button><Button size="sm" loading={pending} disabled={!assign.storeId} onClick={() => act(() => adminAssignSaler(t.id, assign.saler.id, assign.storeId), closeForms)}>Affecter</Button></div>
          </div>
        )}
      </Modal>

      {/* Produit */}
      <Modal isOpen={!!productForm} onClose={closeForms} loading={pending} className="max-w-md p-6 sm:p-7">
        <h3 className="pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">Modifier le produit</h3>
        {productForm && (
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); const f = productForm; act(() => adminUpdateProduct(t.id, f.product.id, { designation: f.designation, categorie: f.categorie, status: f.status as "ACTIVE" }), closeForms); }}>
            <div><Label htmlFor="prod-name">Désignation</Label><Input id="prod-name" value={productForm.designation} onChange={(e) => setProductForm({ ...productForm, designation: e.target.value })} error={!!fieldErr("designation")} hint={fieldErr("designation")} /></div>
            <div><Label htmlFor="prod-cat">Catégorie</Label><Input id="prod-cat" value={productForm.categorie} onChange={(e) => setProductForm({ ...productForm, categorie: e.target.value })} error={!!fieldErr("categorie")} hint={fieldErr("categorie")} /></div>
            <div><Label htmlFor="prod-status">Statut</Label><Select id="prod-status" defaultValue={productForm.status} options={[{ value: "ACTIVE", label: "Actif" }, { value: "INACTIVE", label: "Inactif" }, { value: "ARCHIVED", label: "Archivé" }]} onChange={(v) => setProductForm((f) => (f ? { ...f, status: v } : f))} /></div>
            {formError && !formError.errors && <p role="alert" className="text-sm text-error-600">{formError.msg}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button variant="outline" size="sm" onClick={closeForms} disabled={pending}>Annuler</Button><Button size="sm" type="submit" loading={pending}>Enregistrer</Button></div>
          </form>
        )}
      </Modal>

      {/* Exercice offert */}
      <Modal isOpen={!!grant} onClose={closeForms} loading={pending} className="max-w-md p-6 sm:p-7">
        <h3 className="pr-10 text-lg font-semibold text-gray-800 dark:text-white/90">Offrir un exercice</h3>
        <p className="mt-1 text-sm text-gray-500">L&apos;exercice est activé tout de suite, sans paiement. Il devient l&apos;exercice actif si le compte n&apos;en a pas.</p>
        {grant && (
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); const f = grant; act(() => adminGrantAnnee(t.id, { year: Number(f.year), plan: f.plan, note: f.note }), closeForms); }}>
            <div><Label htmlFor="gr-year">Année</Label><Input id="gr-year" type="number" min="2024" max="2100" value={grant.year} onChange={(e) => setGrant({ ...grant, year: e.target.value })} error={!!fieldErr("year")} hint={fieldErr("year")} /></div>
            <div><Label htmlFor="gr-plan">Pack</Label><Select id="gr-plan" defaultValue={grant.plan} options={[{ value: "STARTER", label: "Starter" }, { value: "BUSINESS", label: "Business" }, { value: "PREMIUM", label: "Premium" }]} onChange={(v) => setGrant((g) => (g ? { ...g, plan: v } : g))} /></div>
            <div><Label htmlFor="gr-note">Raison (obligatoire)</Label><Input id="gr-note" value={grant.note} onChange={(e) => setGrant({ ...grant, note: e.target.value })} placeholder="Ex. Geste commercial, partenariat" error={!!fieldErr("note")} hint={fieldErr("note")} /></div>
            {formError && !formError.errors && <p role="alert" className="text-sm text-error-600">{formError.msg}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button variant="outline" size="sm" onClick={closeForms} disabled={pending}>Annuler</Button><Button size="sm" type="submit" loading={pending}>Offrir l&apos;exercice</Button></div>
          </form>
        )}
      </Modal>
    </>
  );
}
