"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import ActionMenu from "@/components/console/ActionMenu";
import MoneyFigure from "@/components/console/MoneyFigure";
import StatCard from "@/components/console/StatCard";
import { Avatar, Empty, PageHeader, Panel, Segmented, StatusPill, cx, list, pillButton, type Tone } from "@/components/console/ui";
import Money from "@/components/common/Money";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { Drawer } from "@/components/ui/drawer";
import { useCurrency } from "@/context/CurrencyContext";
import { AlertIcon, CheckCircleIcon, CheckLineIcon, GroupIcon, InfoIcon, PlusIcon, TimeIcon } from "@/icons";
import type { ChartData } from "@/lib/argent/aggregate";
import { isCurrency, type Currency, formCurrency } from "@/lib/utils/money";

import { createCreance, marquerRecouvree } from "@/actions/creances.actions";

import {
  ChartPanel,
  ConfirmDrawer,
  DetailFigure,
  DetailList,
  FormError,
  HeroCard,
  HeroProgress,
  LoadError,
  Pager,
  SearchField,
  StepButtons,
  Steps,
  fieldClass,
  fmtDate,
  plural,
  textareaClass,
  usePaged,
} from "../../liquidites/_argent/kit";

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
  chart?: ChartData;
}

type Filter = "ALL" | CreanceStatus | "RETARD";

const STATUS_LABEL: Record<CreanceStatus, string> = { EN_COURS: "En cours", RECOUVREE: "Recouvrée", CONTENTIEUX: "Contentieux" };
const STATUS_TONE: Record<CreanceStatus, Tone> = { EN_COURS: "warning", RECOUVREE: "success", CONTENTIEUX: "error" };

const STEPS = [
  { title: "Client", hint: "Qui vous doit cet argent ?" },
  { title: "Montant et échéance", hint: "Combien, dans quelle devise, et pour quand ?" },
];

const lines = (l: ICreanceSerialized[]) => l.map((i) => ({ amount: i.montant, currency: i.currency }));
const amount = (i: ICreanceSerialized) => (isCurrency(i.currency) ? <Money amount={i.montant} currency={i.currency} /> : `${i.montant} ${i.currency}`);

/* ── Composant ────────────────────────────────────────────── */

export default function CreancesClient({
  shopId,
  anneeId,
  slug,
  initialData,
  role,
}: {
  shopId: string;
  anneeId: string;
  slug: string;
  initialData: CreancesData | null;
  role: "TENANT" | "SALER";
}) {
  const router = useRouter();
  const { preference } = useCurrency();
  const makeForm = () => ({ clientId: "", montant: "", currency: formCurrency(preference), dateEcheance: "", description: "" });

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(makeForm);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [now] = useState(() => Date.now());
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<ICreanceSerialized | null>(null);
  const [toRecover, setToRecover] = useState<ICreanceSerialized | null>(null);
  const [actionError, setActionError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const loadError = initialData === null;
  const items: ICreanceSerialized[] = useMemo(() => initialData?.items ?? [], [initialData]);
  const clients: ClientOption[] = initialData?.clients ?? [];

  const isLate = (i: ICreanceSerialized) => i.status === "EN_COURS" && new Date(i.dateEcheance).getTime() < now;
  const enCours = items.filter((i) => i.status === "EN_COURS");
  const late = enCours.filter(isLate);
  const recouvrees = items.filter((i) => i.status === "RECOUVREE");
  const contentieux = items.filter((i) => i.status === "CONTENTIEUX");
  const nextDue = enCours
    .filter((i) => !isLate(i))
    .reduce<ICreanceSerialized | null>((acc, i) => (!acc || i.dateEcheance < acc.dateEcheance ? i : acc), null);
  const recoveredRate = items.length > 0 ? Math.round((recouvrees.length / items.length) * 100) : 0;

  const q = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      items.filter(
        (i) =>
          (filter === "ALL" || (filter === "RETARD" ? isLate(i) : i.status === filter)) &&
          (!q || (i.clientNom ?? "").toLowerCase().includes(q) || i.reference.toLowerCase().includes(q)),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, filter, q, now],
  );
  const paged = usePaged(visible, `${filter}|${q}`);

  const openForm = () => {
    setForm(makeForm());
    setMessage("");
    setStep(0);
    setOpen(true);
  };

  const nextStep = () => {
    if (!form.clientId) {
      setMessage("Choisissez le client qui vous doit cet argent.");
      return;
    }
    setMessage("");
    setStep(1);
  };

  const submit = async () => {
    const montant = Number(form.montant.replace(",", "."));
    if (!form.clientId) {
      setStep(0);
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

  const askRecover = (item: ICreanceSerialized) => {
    setActionError("");
    setToRecover(item);
  };

  const confirmRecover = async () => {
    if (!toRecover) return;
    setActionLoading(true);
    setActionError("");
    try {
      const result = await marquerRecouvree(toRecover._id);
      if (!result.success) {
        setActionError(result.message);
        return;
      }
      setToRecover(null);
      setDetail(null);
      router.refresh();
    } catch {
      setActionError("Une erreur inattendue s'est produite.");
    } finally {
      setActionLoading(false);
    }
  };

  const addButton = (
    <button type="button" onClick={openForm} className={pillButton.primary}>
      <span className={pillButton.primaryIcon}>
        <PlusIcon aria-hidden="true" />
      </span>
      Ajouter une créance
    </button>
  );

  const filterOptions: Array<{ value: Filter; label: string; count: number }> = [
    { value: "ALL", label: "Toutes", count: items.length },
    { value: "EN_COURS", label: "En cours", count: enCours.length },
    { value: "RETARD", label: "En retard", count: late.length },
    { value: "RECOUVREE", label: "Recouvrées", count: recouvrees.length },
    { value: "CONTENTIEUX", label: "Contentieux", count: contentieux.length },
  ];

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        crumbs={[
          { label: "Tableau de bord", href: "/dashboard" },
          { label: "Argent" },
          { label: "Créances", href: `/creances/${slug}` },
          { label: `Exercice ${initialData?.anneeLabel ?? slug}` },
        ]}
        title="Créances"
        subtitle={`L'argent que vos clients vous doivent${initialData?.storeDesignation ? ` · ${initialData.storeDesignation}` : ""}.`}
        actions={addButton}
      />

      {/* 1. Résumé : chiffres clés */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          index={1}
          icon={<TimeIcon />}
          iconColor="warning"
          label="Créances en cours"
          value={loadError ? "—" : enCours.length.toLocaleString("fr-FR")}
          hint={loadError ? undefined : late.length > 0 ? `dont ${late.length} en retard` : "Aucune en retard"}
        />
        <StatCard
          index={2}
          icon={<AlertIcon />}
          iconColor="error"
          label="Échues, non payées"
          value={loadError ? "—" : <MoneyFigure lines={lines(late)} emptyLabel="Aucun retard" />}
          hint={loadError ? undefined : `${late.length} ${plural(late.length, "créance en retard", "créances en retard")}`}
        />
        <StatCard
          index={3}
          icon={<CheckCircleIcon />}
          iconColor="success"
          label="Déjà recouvrées"
          value={loadError ? "—" : <MoneyFigure lines={lines(recouvrees)} emptyLabel="Aucune" />}
          hint={loadError ? undefined : `${recouvrees.length} ${plural(recouvrees.length, "créance", "créances")}`}
        />
        <StatCard
          index={4}
          icon={<InfoIcon />}
          label="En contentieux"
          value={loadError ? "—" : <MoneyFigure lines={lines(contentieux)} emptyLabel="Aucune" />}
          hint={loadError ? undefined : contentieux.length > 0 ? `${contentieux.length} ${plural(contentieux.length, "dossier", "dossiers")} · hors reste à recouvrer` : "Aucun litige"}
        />
      </div>

      {/* 2. Carte héros + graphique */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <HeroCard
          index={5}
          className="lg:col-span-4"
          eyebrow="Reste à recouvrer"
          title="Créances en cours, hors contentieux, par devise"
          lines={loadError ? [] : lines(enCours)}
          emptyLabel={loadError ? "Indisponible" : "Rien à recouvrer"}
          footer={nextDue ? `Prochaine échéance le ${fmtDate(nextDue.dateEcheance)}${nextDue.clientNom ? ` · ${nextDue.clientNom}` : ""}` : late.length > 0 ? "Toutes les créances en cours sont échues" : "Aucune échéance à venir"}
        >
          {items.length > 0 && (
            <HeroProgress
              percent={recoveredRate}
              left={`${recouvrees.length} sur ${items.length} ${plural(items.length, "créance recouvrée", "créances recouvrées")}`}
              right={`${recoveredRate} %`}
            />
          )}
        </HeroCard>
        <ChartPanel
          index={6}
          className="lg:col-span-8"
          title="À encaisser par mois d'échéance"
          subtitle="Créances en cours, par mois"
          chart={initialData?.chart ?? null}
          emptyTitle="Aucune échéance à afficher"
          emptyHint="Le graphique montre, mois par mois, l'argent que vos clients doivent encore vous payer."
          outsideNote={(n) => `${n} ${plural(n, "créance a son", "créances ont leur")} échéance hors de la période de l'exercice et ${plural(n, "n'apparaît", "n'apparaissent")} pas ici (elles restent dans le reste à recouvrer).`}
        />
      </div>

      {/* 3. Détail : liste des créances en cartes */}
      <Panel
        index={7}
        title="Toutes les créances"
        subtitle="La plus récente en premier. Touchez une carte pour voir le détail."
        
      >
        {loadError ? (
          <LoadError icon={<GroupIcon />} what="les créances" />
        ) : items.length === 0 ? (
          <Empty icon={<GroupIcon />} title="Aucune créance" hint="Notez ici l'argent qu'un client vous doit, pour ne pas oublier de le réclamer." action={addButton} />
        ) : (
          <>
            <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <SearchField id="cre-recherche" label="Rechercher une créance" value={query} onChange={setQuery} placeholder="Client ou référence" />
              <Segmented<Filter> value={filter} onChange={setFilter} options={filterOptions.filter((o) => o.value === "ALL" || o.count > 0)} />
            </div>
            {visible.length === 0 ? (
              <Empty
                icon={<GroupIcon />}
                title="Aucune créance ne correspond"
                hint="Changez de filtre ou de recherche."
                action={
                  <button type="button" onClick={() => { setFilter("ALL"); setQuery(""); }} className="text-sm text-brand-600 hover:underline dark:text-brand-300">
                    Tout afficher
                  </button>
                }
              />
            ) : (
              <ul className={list.grid}>
                {paged.slice.map((item) => {
                  const nom = item.clientNom || "Client";
                  return (
                    <li key={item._id} className={list.card}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar name={nom} seed={item.clientId} />
                          <div className="min-w-0">
                            <button type="button" onClick={() => setDetail(item)} className={cx(list.title, list.stretched, "block max-w-full text-left")}>
                              {nom}
                            </button>
                            <p className={list.sub}>{item.reference}</p>
                          </div>
                        </div>
                        <div className="relative z-10 -mr-1 -mt-1">
                          <ActionMenu
                            label={`Actions pour la créance ${item.reference}`}
                            items={[
                              { label: "Voir le détail", onClick: () => setDetail(item) },
                              { label: "Marquer comme recouvrée", onClick: () => askRecover(item), hidden: role !== "TENANT" || item.status !== "EN_COURS" },
                            ]}
                          />
                        </div>
                      </div>
                      <div className="mt-4 flex items-end justify-between gap-3">
                        <p className={list.amount}>{amount(item)}</p>
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <StatusPill tone={STATUS_TONE[item.status]}>{STATUS_LABEL[item.status]}</StatusPill>
                          {isLate(item) && <StatusPill tone="error" dot={false}>En retard</StatusPill>}
                        </div>
                      </div>
                      <p className={cx(list.meta, "mt-3")}>Échéance le {fmtDate(item.dateEcheance)}</p>
                    </li>
                  );
                })}
              </ul>
            )}
            <Pager page={paged.page} totalPages={paged.totalPages} onPage={paged.setPage} />
          </>
        )}
      </Panel>

      {/* Fiche d'une créance */}
      <Drawer isOpen={detail !== null} onClose={() => setDetail(null)} title={detail?.clientNom || "Créance"} description={detail ? `Référence ${detail.reference}` : undefined}>
        {detail && (
          <div className="space-y-4">
            <DetailFigure
              label="Montant dû"
              note={
                <>
                  <StatusPill tone={STATUS_TONE[detail.status]}>{STATUS_LABEL[detail.status]}</StatusPill>
                  {isLate(detail) && <StatusPill tone="error" dot={false}>En retard</StatusPill>}
                </>
              }
            >
              {amount(detail)}
            </DetailFigure>
            <DetailList
              rows={[
                { label: "Client", value: detail.clientNom || "—" },
                { label: "Date d'échéance", value: fmtDate(detail.dateEcheance) },
                { label: "Créée le", value: fmtDate(detail.dateCreation) },
                { label: "Boutique", value: initialData?.storeDesignation ?? "—" },
                { label: "Liée à une vente", value: "Oui", hidden: !detail.commandeId },
                { label: "Référence", value: detail.reference, mono: true },
                { label: "Description", value: detail.description, hidden: !detail.description },
              ]}
            />
            {role === "TENANT" && detail.status === "EN_COURS" && (
              <button type="button" onClick={() => askRecover(detail)} className={cx(pillButton.primary, "w-full justify-center px-5")}>
                <span className={pillButton.primaryIcon}>
                  <CheckLineIcon aria-hidden="true" />
                </span>
                Marquer comme recouvrée
              </button>
            )}
          </div>
        )}
      </Drawer>

      <ConfirmDrawer
        isOpen={toRecover !== null}
        tone="brand"
        icon={<CheckLineIcon />}
        title="Marquer comme recouvrée"
        description={toRecover ? `${toRecover.clientNom ? `Le client ${toRecover.clientNom}` : "Le client"} a payé la créance ${toRecover.reference} ? Elle sortira du reste à recouvrer et passera dans les créances recouvrées.` : ""}
        confirmLabel="Oui, elle est recouvrée"
        error={actionError}
        loading={actionLoading}
        onCancel={() => setToRecover(null)}
        onConfirm={confirmRecover}
      />

      {/* Création en deux étapes */}
      <Drawer loading={loading} isOpen={open} onClose={() => setOpen(false)} title="Nouvelle créance" description="Enregistrez de l'argent qu'un client vous doit.">
        <Steps current={step + 1} total={STEPS.length} title={STEPS[step].title} hint={STEPS[step].hint} />
        {step === 0 && (
          <div className="space-y-4">
            <div>
              <Label htmlFor="cre-client">Client *</Label>
              {clients.length > 0 ? (
                <select id="cre-client" value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })} className={fieldClass}>
                  <option value="">Choisir un client</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nom}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Aucun client n&apos;est enregistré.{" "}
                  <Link href="/clients" className="font-medium text-brand-500 underline">
                    Voir les clients
                  </Link>
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="cre-description">Description</Label>
              <textarea id="cre-description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={textareaClass} placeholder="Par exemple : marchandises livrées à crédit" />
            </div>
            <FormError message={message} />
            <StepButtons onNext={nextStep} nextLabel="Suivant" />
          </div>
        )}
        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="cre-montant">Montant dû *</Label>
                <Input id="cre-montant" type="number" min="0" step={0.01} required value={form.montant} onChange={(e) => setForm({ ...form, montant: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="cre-devise">Devise *</Label>
                <select id="cre-devise" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as Currency })} className={fieldClass}>
                  <option value="CDF">CDF (franc congolais)</option>
                  <option value="USD">USD (dollar)</option>
                </select>
              </div>
            </div>
            <div>
              <Label htmlFor="cre-echeance">Date d&apos;échéance *</Label>
              <Input id="cre-echeance" type="date" required value={form.dateEcheance} onChange={(e) => setForm({ ...form, dateEcheance: e.target.value })} />
            </div>
            <FormError message={message} />
            <StepButtons
              onBack={() => {
                setStep(0);
                setMessage("");
              }}
              onNext={submit}
              nextLabel="Enregistrer"
              loading={loading}
            />
          </div>
        )}
      </Drawer>
    </div>
  );
}
