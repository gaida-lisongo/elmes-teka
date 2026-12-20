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
import Button from "@/components/ui/button/Button";
import { Drawer } from "@/components/ui/drawer";
import ActionMenu from "@/components/platform/ActionMenu";
import { Avatar, Empty, Panel, Segmented, StatusPill, cx, list, type Tone } from "@/components/platform/ui";
import { BoxIcon, DollarLineIcon, PlusIcon, ShootingStarIcon, UserIcon } from "@/icons";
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

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Actif", SUSPENDED: "Suspendu", PENDING: "En attente", INACTIVE: "Inactif", ARCHIVED: "Archivé", PENDING_PAYMENT: "Paiement en attente",
  CONFIRMED: "Confirmée", PAID: "Payée", DELIVERED: "Livrée", CANCELLED: "Annulée", DRAFT: "Brouillon",
};

const money = (n: number, c: string) => `${n.toLocaleString("fr-FR")} ${c}`;
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("fr-FR") : "-");

const TONE: Record<string, Tone> = {
  ACTIVE: "success", PAID: "success", DELIVERED: "success", CONFIRMED: "info",
  SUSPENDED: "error", CANCELLED: "error",
  PENDING: "warning", PENDING_PAYMENT: "warning",
  INACTIVE: "neutral", ARCHIVED: "neutral", DRAFT: "neutral",
};
const tone = (status: string): Tone => TONE[status] ?? "neutral";

function SubTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h3 className="text-[15px] font-normal text-gray-900 dark:text-white">{children}</h3>
      {action}
    </div>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex h-10 items-center gap-2 rounded-full bg-brand-500 pl-1.5 pr-4 text-sm font-medium text-white shadow-[0_8px_18px_-8px_rgba(18,74,153,0.7)] transition hover:bg-brand-600">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20 [&_svg]:h-4 [&_svg]:w-4">
        <PlusIcon />
      </span>
      {label}
    </button>
  );
}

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
      {toast && (
        <div role="status" aria-live="polite" className={cx("flex items-start justify-between gap-3 rounded-2xl px-4 py-3 text-sm", toast.ok ? "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-400" : "bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-400")}>
          <p>
            <strong className="font-medium">{toast.ok ? "C'est fait · " : "Action impossible · "}</strong>
            {toast.msg}
          </p>
          <button type="button" onClick={() => setToast(null)} className="shrink-0 text-xs underline">Masquer</button>
        </div>
      )}

      <Panel
        index={7}
        title="Gestion du compte"
        subtitle={`${t.nRef} · ${t.plan ? `pack ${t.plan}` : "aucun pack payé"}${t.activeAnnee ? ` · exercice ${t.activeAnnee.label}` : ""}`}
      >
        <div role="tablist" aria-label="Sections du compte" className="mb-5">
          <Segmented
            value={tab}
            onChange={(v) => setTab(v as TabId)}
            options={TABS.map((x) => ({
              value: x.id,
              label: x.label,
              count: x.id === "stores" ? t.stores.length : x.id === "salers" ? t.salers.length : x.id === "products" ? t.products.length : x.id === "payments" ? t.annees.length : undefined,
            }))}
          />
        </div>

        <div role="tabpanel" aria-label={TABS.find((x) => x.id === tab)?.label} className="space-y-5">
          {tab === "overview" && (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                  ["Boutiques", t.stats.stores],
                  ["Vendeurs", t.stats.salers],
                  ["Produits", t.stats.products],
                  ["Clients", t.stats.customers],
                  ["Exercices", t.stats.annees],
                  ["Unités en stock", t.stats.stockUnits.toLocaleString("fr-FR")],
                  ["Ventes (exercice actif)", t.stats.salesCount],
                  ["Recettes", t.stats.revenue.length ? t.stats.revenue.map((r) => money(r.amount, r.currency)).join(" · ") : "0"],
                ].map(([label, value]) => (
                  <div key={String(label)} className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                    <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
                    <p className="num mt-1.5 truncate text-[22px] font-light leading-tight text-gray-900 dark:text-white">{value}</p>
                  </div>
                ))}
              </div>
              {!t.plan && (
                <p className="rounded-2xl bg-warning-50 px-4 py-3 text-sm text-warning-800 dark:bg-warning-500/10 dark:text-warning-300">
                  Aucun pack payé : ce compte n&apos;a pas d&apos;exercice actif et payé. Ouvrez « Exercices et paiements » pour vérifier ou valider un paiement.
                </p>
              )}
              <SubTitle>Dernières ventes</SubTitle>
              {t.activity.length === 0 ? (
                <Empty icon={<BoxIcon />} title="Aucune vente" hint="Aucune vente enregistrée sur l'exercice actif." />
              ) : (
                <ul className={list.grid}>
                  {t.activity.map((a) => (
                    <li key={a.id} className={list.card}>
                      <div className="flex items-start justify-between gap-3">
                        <p className="truncate font-mono text-xs text-gray-500 dark:text-gray-400">{a.reference}</p>
                        <StatusPill tone={tone(a.status)}>{STATUS_LABEL[a.status] ?? a.status}</StatusPill>
                      </div>
                      <div className="mt-4 flex items-end justify-between gap-3">
                        <p className={list.amount}>{money(a.total, a.currency)}</p>
                        <span className={list.meta}>{new Date(a.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {tab === "stores" && (
            <>
              <SubTitle action={<AddButton label="Nouvelle boutique" onClick={() => { setFormError(null); setStoreForm({ store: null, designation: "", description: "" }); }} />}>Boutiques</SubTitle>
              {t.stores.length === 0 ? (
                <Empty icon={<BoxIcon />} title="Aucune boutique" hint="Ce compte n'a encore aucune boutique." />
              ) : (
                <ul className={list.grid}>
                  {t.stores.map((s) => (
                    <li key={s.id} className={list.card}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar name={s.designation} seed={s.id} />
                          <div className="min-w-0">
                            <p className={list.title}>{s.designation}</p>
                            <p className={list.sub}>{s.description || s.reference}</p>
                          </div>
                        </div>
                        {s.status !== "ARCHIVED" && (
                          <ActionMenu
                            label={`Actions sur ${s.designation}`}
                            items={[
                              { label: "Modifier", onClick: () => { setFormError(null); setStoreForm({ store: s, designation: s.designation, description: s.description }); } },
                              { label: s.status === "ACTIVE" ? "Désactiver" : "Réactiver", onClick: () => ask({ title: s.status === "ACTIVE" ? "Désactiver la boutique ?" : "Réactiver la boutique ?", text: `${s.designation} sera ${s.status === "ACTIVE" ? "désactivée" : "réactivée"}.`, label: "Confirmer", run: () => adminUpdateStore(t.id, s.id, { status: s.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" }) }) },
                              { label: "Archiver", danger: true, onClick: () => ask({ title: "Archiver la boutique ?", text: `${s.designation} sera archivée et libérera sa place dans le pack. Ses ventes passées sont conservées.`, label: "Archiver", danger: true, run: () => adminArchiveStore(t.id, s.id) }) },
                            ]}
                          />
                        )}
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-1.5">
                        <StatusPill tone={tone(s.status)}>{STATUS_LABEL[s.status] ?? s.status}</StatusPill>
                        <StatusPill tone="neutral" dot={false}>
                          {s.salers} vendeur{s.salers > 1 ? "s" : ""}
                        </StatusPill>
                        <span className="ml-auto font-mono text-[11px] text-gray-400">{s.reference}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {tab === "salers" && (
            <>
              <SubTitle action={<AddButton label="Nouveau vendeur" onClick={() => { setFormError(null); setSalerForm({ pseudo: "", telephone: "", email: "", password: "", storeId: "" }); }} />}>Vendeurs</SubTitle>
              {t.salers.length === 0 ? (
                <Empty icon={<UserIcon />} title="Aucun vendeur" hint="Aucun vendeur pour ce compte." />
              ) : (
                <ul className={list.grid}>
                  {t.salers.map((s) => (
                    <li key={s.id} className={list.card}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar name={s.pseudo} seed={s.id} />
                          <div className="min-w-0">
                            <p className={list.title}>{s.pseudo}</p>
                            <p className={list.sub}>{s.storeName ?? "Non affecté"}</p>
                          </div>
                        </div>
                        <ActionMenu
                          label={`Actions sur ${s.pseudo}`}
                          items={[
                            { label: "Affecter à une boutique", onClick: () => { setFormError(null); setAssign({ saler: s, storeId: s.storeId ?? "" }); } },
                            { label: "Retirer de la boutique", hidden: !s.storeId, onClick: () => ask({ title: "Retirer de la boutique ?", text: `${s.pseudo} n'aura plus accès à ${s.storeName}.`, label: "Retirer", run: () => adminAssignSaler(t.id, s.id, null) }) },
                            { label: s.status === "ACTIVE" ? "Suspendre" : "Réactiver", onClick: () => ask({ title: s.status === "ACTIVE" ? "Suspendre ce vendeur ?" : "Réactiver ce vendeur ?", text: s.status === "ACTIVE" ? `${s.pseudo} ne pourra plus se connecter.` : `${s.pseudo} pourra de nouveau se connecter.`, label: s.status === "ACTIVE" ? "Suspendre" : "Réactiver", run: () => adminSetSalerStatus(t.id, s.id, s.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE") }) },
                            { label: "Réinitialiser le mot de passe", onClick: () => ask({ title: "Réinitialiser le mot de passe ?", text: `Un mot de passe temporaire sera créé pour ${s.pseudo}. Il ne s'affichera qu'une seule fois.`, label: "Réinitialiser", run: async () => { const r = await adminResetSalerPassword(t.id, s.id); if (r.success && r.data) setTempPassword({ pseudo: s.pseudo, password: r.data.password }); return r; } }) },
                            { label: "Supprimer", danger: true, onClick: () => ask({ title: "Supprimer ce vendeur ?", text: `${s.pseudo} perdra son accès. Ses ventes passées sont conservées.`, label: "Supprimer", danger: true, run: () => adminDeleteSaler(t.id, s.id) }) },
                          ]}
                        />
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-1.5">
                        <StatusPill tone={tone(s.status)}>{STATUS_LABEL[s.status] ?? s.status}</StatusPill>
                        <span className="ml-auto font-mono text-[11px] text-gray-400">{s.matricule}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {tab === "products" && (
            <>
              <SubTitle>Produits</SubTitle>
              {t.products.length === 0 ? (
                <Empty icon={<BoxIcon />} title="Aucun produit" hint="Ce compte n'a encore aucun produit." />
              ) : (
                <ul className={list.grid}>
                  {t.products.map((p) => (
                    <li key={p.id} className={list.card}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className={list.title}>{p.designation}</p>
                          <p className={list.sub}>{p.categorie}</p>
                        </div>
                        <ActionMenu
                          label={`Actions sur ${p.designation}`}
                          items={[
                            { label: "Modifier", onClick: () => { setFormError(null); setProductForm({ product: p, designation: p.designation, categorie: p.categorie, status: p.status }); } },
                            { label: "Archiver", danger: true, hidden: p.status === "ARCHIVED", onClick: () => ask({ title: "Archiver le produit ?", text: `${p.designation} n'apparaîtra plus à la vente.`, label: "Archiver", danger: true, run: () => adminUpdateProduct(t.id, p.id, { status: "ARCHIVED" }) }) },
                          ]}
                        />
                      </div>
                      <div className="mt-4 flex items-end justify-between gap-3">
                        <p className="num truncate text-lg font-light text-gray-900 dark:text-white">{p.prices.map((x) => money(x.amount, x.currency)).join(" · ") || "—"}</p>
                        <StatusPill tone={tone(p.status)}>{STATUS_LABEL[p.status] ?? p.status}</StatusPill>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {tab === "payments" && (
            <>
              <SubTitle action={<AddButton label="Offrir un exercice" onClick={() => { setFormError(null); setGrant({ year: String(new Date().getFullYear()), plan: "STARTER", note: "" }); }} />}>Exercices</SubTitle>
              {t.annees.length === 0 ? (
                <Empty icon={<DollarLineIcon />} title="Aucun exercice" hint="Ce compte n'a jamais lancé d'abonnement." />
              ) : (
                <ul className={list.grid}>
                  {t.annees.map((a) => (
                    <li key={a.id} className={cx(list.card, a.isActiveAnnee && "ring-2 ring-brand-400/60")}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className={list.title}>Exercice {a.label}</p>
                          <p className={list.sub}>
                            {STATUS_LABEL[a.status] ?? a.status}
                            {a.isActiveAnnee ? " · exercice actif" : ""}
                          </p>
                        </div>
                        <PaymentActions tenantId={t.id} annee={a} tenantName={t.designation} />
                      </div>
                      <div className="mt-4 flex items-end justify-between gap-3">
                        <div>
                          <p className={list.amount}>
                            {a.amount === 0 && a.providerStatus === "PAID" ? "Offert" : money(a.amount, a.currency)}
                          </p>
                          {a.discount && <p className={cx(list.meta, "mt-1.5")}>Réduction {a.discount}</p>}
                        </div>
                        <div className="flex flex-col items-end gap-1.5">
                          <ProviderBadge status={a.providerStatus} manual={!!a.manual} />
                          <span className={list.meta}>
                            {[a.plan, a.paidAt ? `payé le ${day(a.paidAt)}` : ""].filter(Boolean).join(" · ")}
                          </span>
                        </div>
                      </div>
                      {a.manual && <p className={cx(list.meta, "mt-3")}>Validé par {a.manual.by} le {day(a.manual.at)} : {a.manual.note}</p>}
                      {!a.manual && a.message && a.providerStatus !== "PAID" && <p className={cx(list.meta, "mt-3 line-clamp-2")}>{a.message}</p>}
                    </li>
                  ))}
                </ul>
              )}

              <SubTitle>Changements de pack</SubTitle>
              {t.annees.every((a) => a.upgrades.length === 0) ? (
                <Empty icon={<ShootingStarIcon />} title="Aucun changement de pack" />
              ) : (
                <ul className={list.grid}>
                  {t.annees.flatMap((a) =>
                    a.upgrades.map((u) => (
                      <li key={`${a.id}-${u.reference}`} className={list.card}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className={list.title}>
                              {u.from ?? "?"} → {u.target}
                            </p>
                            <p className={list.sub}>Exercice {a.label}</p>
                          </div>
                          <ProviderBadge status={u.status} />
                        </div>
                        <div className="mt-4 flex items-end justify-between gap-3">
                          <p className={list.amount}>{money(u.amount, "USD")}</p>
                          <span className={list.meta}>{day(u.createdAt)}</span>
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </>
          )}
        </div>
      </Panel>

      {/* Confirmation générique */}
      <Drawer isOpen={!!confirm} onClose={closeForms} loading={pending} title={confirm?.title ?? ""}>
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{confirm?.text}</p>
        {formError && <p role="alert" className="mt-3 text-sm text-error-600">{formError.msg}</p>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" size="sm" onClick={closeForms} disabled={pending}>Annuler</Button>
          <Button size="sm" loading={pending} className={confirm?.danger ? "bg-error-500 hover:bg-error-600" : ""} onClick={() => confirm && act(confirm.run, () => setConfirm(null))}>{confirm?.label}</Button>
        </div>
      </Drawer>

      {/* Mot de passe temporaire (affiché une seule fois) */}
      <Drawer isOpen={!!tempPassword} onClose={() => setTempPassword(null)} title="Nouveau mot de passe">
        <p className="mt-2 text-sm text-gray-500">Transmettez-le à {tempPassword?.pseudo}. Il ne sera plus affiché après la fermeture de cette fenêtre.</p>
        <p className="mt-4 select-all rounded-lg bg-gray-100 px-4 py-3 text-center font-mono text-base text-gray-800 dark:bg-gray-800 dark:text-white">{tempPassword?.password}</p>
        <div className="mt-6 flex justify-end"><Button size="sm" onClick={() => setTempPassword(null)}>J&apos;ai noté le mot de passe</Button></div>
      </Drawer>

      {/* Boutique */}
      <Drawer isOpen={!!storeForm} onClose={closeForms} loading={pending} title={storeForm?.store ? "Modifier la boutique" : "Nouvelle boutique"}>
        {storeForm && (
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); const f = storeForm; act(() => f.store ? adminUpdateStore(t.id, f.store.id, { designation: f.designation, description: f.description }) : adminCreateStore(t.id, { designation: f.designation, description: f.description }), closeForms); }}>
            <div><Label htmlFor="store-name">Désignation</Label><Input id="store-name" value={storeForm.designation} onChange={(e) => setStoreForm({ ...storeForm, designation: e.target.value })} error={!!fieldErr("designation")} hint={fieldErr("designation")} /></div>
            <div><Label htmlFor="store-desc">Description</Label><Input id="store-desc" value={storeForm.description} onChange={(e) => setStoreForm({ ...storeForm, description: e.target.value })} error={!!fieldErr("description")} hint={fieldErr("description")} /></div>
            {formError && !formError.errors && <p role="alert" className="text-sm text-error-600">{formError.msg}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button variant="outline" size="sm" onClick={closeForms} disabled={pending}>Annuler</Button><Button size="sm" type="submit" loading={pending}>Enregistrer</Button></div>
          </form>
        )}
      </Drawer>

      {/* Vendeur */}
      <Drawer isOpen={!!salerForm} onClose={closeForms} loading={pending} title="Nouveau vendeur">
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
      </Drawer>

      {/* Affectation */}
      <Drawer isOpen={!!assign} onClose={closeForms} loading={pending} title={`Affecter ${assign?.saler.pseudo ?? ""}`}>
        {assign && (
          <div className="mt-4 space-y-4">
            {storeOptions.length === 0 ? <p className="text-sm text-gray-500">Créez d&apos;abord une boutique pour ce compte.</p> : (
              <div><Label htmlFor="assign-store">Boutique</Label><Select id="assign-store" options={storeOptions} defaultValue={assign.storeId} placeholder="Choisir une boutique" onChange={(v) => setAssign((a) => (a ? { ...a, storeId: v } : a))} /></div>
            )}
            {formError && <p role="alert" className="text-sm text-error-600">{formError.msg}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button variant="outline" size="sm" onClick={closeForms} disabled={pending}>Annuler</Button><Button size="sm" loading={pending} disabled={!assign.storeId} onClick={() => act(() => adminAssignSaler(t.id, assign.saler.id, assign.storeId), closeForms)}>Affecter</Button></div>
          </div>
        )}
      </Drawer>

      {/* Produit */}
      <Drawer isOpen={!!productForm} onClose={closeForms} loading={pending} title="Modifier le produit">
        {productForm && (
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); const f = productForm; act(() => adminUpdateProduct(t.id, f.product.id, { designation: f.designation, categorie: f.categorie, status: f.status as "ACTIVE" }), closeForms); }}>
            <div><Label htmlFor="prod-name">Désignation</Label><Input id="prod-name" value={productForm.designation} onChange={(e) => setProductForm({ ...productForm, designation: e.target.value })} error={!!fieldErr("designation")} hint={fieldErr("designation")} /></div>
            <div><Label htmlFor="prod-cat">Catégorie</Label><Input id="prod-cat" value={productForm.categorie} onChange={(e) => setProductForm({ ...productForm, categorie: e.target.value })} error={!!fieldErr("categorie")} hint={fieldErr("categorie")} /></div>
            <div><Label htmlFor="prod-status">Statut</Label><Select id="prod-status" defaultValue={productForm.status} options={[{ value: "ACTIVE", label: "Actif" }, { value: "INACTIVE", label: "Inactif" }, { value: "ARCHIVED", label: "Archivé" }]} onChange={(v) => setProductForm((f) => (f ? { ...f, status: v } : f))} /></div>
            {formError && !formError.errors && <p role="alert" className="text-sm text-error-600">{formError.msg}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button variant="outline" size="sm" onClick={closeForms} disabled={pending}>Annuler</Button><Button size="sm" type="submit" loading={pending}>Enregistrer</Button></div>
          </form>
        )}
      </Drawer>

      {/* Exercice offert */}
      <Drawer isOpen={!!grant} onClose={closeForms} loading={pending} title="Offrir un exercice">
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
      </Drawer>
    </>
  );
}
