"use client";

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
import { AlertIcon, BoxIconLine, CheckCircleIcon, CheckLineIcon, InfoIcon, PlusIcon, TimeIcon } from "@/icons";
import type { ChartData } from "@/lib/argent/aggregate";
import { isCurrency, type Currency, formCurrency } from "@/lib/utils/money";

import { createDette, marquerRemboursee } from "@/actions/dettes.actions";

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

type DetteStatus = "EN_COURS" | "REMBOURSEE" | "LITIGIEUSE";

interface IDetteSerialized {
  _id: string;
  shopId: string;
  anneeId: string;
  fournisseurNom: string;
  fournisseurTel?: string;
  designation: string;
  montant: number;
  currency: string;
  dateEcheance: string;
  dateCreation: string;
  status: DetteStatus;
  reference: string;
  description?: string;
  createdAt: string;
}

interface DettesData {
  items: IDetteSerialized[];
  anneeLabel?: string;
  storeDesignation?: string;
  chart?: ChartData;
}

type Filter = "ALL" | DetteStatus | "RETARD";

const STATUS_LABEL: Record<DetteStatus, string> = { EN_COURS: "En cours", REMBOURSEE: "Remboursée", LITIGIEUSE: "Litigieuse" };
const STATUS_TONE: Record<DetteStatus, Tone> = { EN_COURS: "warning", REMBOURSEE: "success", LITIGIEUSE: "error" };

const STEPS = [
  { title: "Fournisseur", hint: "À qui devez-vous de l'argent, et pour quoi ?" },
  { title: "Montant et échéance", hint: "Combien, dans quelle devise, et pour quand ?" },
];

const lines = (l: IDetteSerialized[]) => l.map((i) => ({ amount: i.montant, currency: i.currency }));
const amount = (i: IDetteSerialized) => (isCurrency(i.currency) ? <Money amount={i.montant} currency={i.currency} /> : `${i.montant} ${i.currency}`);

/* ── Composant ────────────────────────────────────────────── */

export default function DettesClient({
  shopId,
  anneeId,
  slug,
  initialData,
  role,
}: {
  shopId: string;
  anneeId: string;
  slug: string;
  initialData: DettesData | null;
  role: "TENANT" | "SALER";
}) {
  const router = useRouter();
  const { preference } = useCurrency();
  const makeForm = () => ({
    fournisseurNom: "",
    fournisseurTel: "",
    designation: "",
    montant: "",
    currency: formCurrency(preference),
    dateEcheance: "",
    description: "",
  });

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(makeForm);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [now] = useState(() => Date.now());
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<IDetteSerialized | null>(null);
  const [toRepay, setToRepay] = useState<IDetteSerialized | null>(null);
  const [actionError, setActionError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const loadError = initialData === null;
  const items: IDetteSerialized[] = useMemo(() => initialData?.items ?? [], [initialData]);

  const isLate = (i: IDetteSerialized) => i.status === "EN_COURS" && new Date(i.dateEcheance).getTime() < now;
  const enCours = items.filter((i) => i.status === "EN_COURS");
  const late = enCours.filter(isLate);
  const remboursees = items.filter((i) => i.status === "REMBOURSEE");
  const litigieuses = items.filter((i) => i.status === "LITIGIEUSE");
  const nextDue = enCours
    .filter((i) => !isLate(i))
    .reduce<IDetteSerialized | null>((acc, i) => (!acc || i.dateEcheance < acc.dateEcheance ? i : acc), null);
  const repaidRate = items.length > 0 ? Math.round((remboursees.length / items.length) * 100) : 0;

  const q = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      items.filter(
        (i) =>
          (filter === "ALL" || (filter === "RETARD" ? isLate(i) : i.status === filter)) &&
          (!q || i.fournisseurNom.toLowerCase().includes(q) || i.designation.toLowerCase().includes(q) || i.reference.toLowerCase().includes(q)),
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

  const validateFirst = () => {
    if (!form.fournisseurNom.trim()) return "Indiquez le nom du fournisseur.";
    if (!form.designation.trim()) return "Indiquez ce que cette dette a servi à acheter.";
    return "";
  };

  const nextStep = () => {
    const err = validateFirst();
    setMessage(err);
    if (!err) setStep(1);
  };

  const submit = async () => {
    const err = validateFirst();
    if (err) {
      setStep(0);
      setMessage(err);
      return;
    }
    const montant = Number(form.montant.replace(",", "."));
    if (!Number.isFinite(montant) || montant <= 0) {
      setMessage("Le montant doit être supérieur à 0.");
      return;
    }
    if (!form.dateEcheance) {
      setMessage("Indiquez la date à laquelle vous devez payer.");
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const result = await createDette({ ...form, montant, shopId, anneeId });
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

  const askRepay = (item: IDetteSerialized) => {
    setActionError("");
    setToRepay(item);
  };

  const confirmRepay = async () => {
    if (!toRepay) return;
    setActionLoading(true);
    setActionError("");
    try {
      const result = await marquerRemboursee(toRepay._id);
      if (!result.success) {
        setActionError(result.message);
        return;
      }
      setToRepay(null);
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
      Ajouter une dette
    </button>
  );

  const filterOptions: Array<{ value: Filter; label: string; count: number }> = [
    { value: "ALL", label: "Toutes", count: items.length },
    { value: "EN_COURS", label: "En cours", count: enCours.length },
    { value: "RETARD", label: "En retard", count: late.length },
    { value: "REMBOURSEE", label: "Remboursées", count: remboursees.length },
    { value: "LITIGIEUSE", label: "Litigieuses", count: litigieuses.length },
  ];

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        crumbs={[
          { label: "Tableau de bord", href: "/dashboard" },
          { label: "Argent" },
          { label: "Dettes", href: `/dettes/${slug}` },
          { label: `Exercice ${initialData?.anneeLabel ?? slug}` },
        ]}
        title="Dettes"
        subtitle={`L'argent que vous devez à vos fournisseurs${initialData?.storeDesignation ? ` · ${initialData.storeDesignation}` : ""}.`}
        actions={addButton}
      />

      {/* 1. Résumé : chiffres clés */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          index={1}
          icon={<TimeIcon />}
          iconColor="warning"
          label="Dettes en cours"
          value={loadError ? "—" : enCours.length.toLocaleString("fr-FR")}
          hint={loadError ? undefined : late.length > 0 ? `dont ${late.length} en retard` : "Aucune en retard"}
        />
        <StatCard
          index={2}
          icon={<AlertIcon />}
          iconColor="error"
          label="Échues, non payées"
          value={loadError ? "—" : <MoneyFigure lines={lines(late)} emptyLabel="Aucun retard" />}
          hint={loadError ? undefined : `${late.length} ${plural(late.length, "dette en retard", "dettes en retard")}`}
        />
        <StatCard
          index={3}
          icon={<CheckCircleIcon />}
          iconColor="success"
          label="Déjà remboursées"
          value={loadError ? "—" : <MoneyFigure lines={lines(remboursees)} emptyLabel="Aucune" />}
          hint={loadError ? undefined : `${remboursees.length} ${plural(remboursees.length, "dette", "dettes")}`}
        />
        <StatCard
          index={4}
          icon={<InfoIcon />}
          label="Litigieuses"
          value={loadError ? "—" : <MoneyFigure lines={lines(litigieuses)} emptyLabel="Aucune" />}
          hint={loadError ? undefined : litigieuses.length > 0 ? `${litigieuses.length} ${plural(litigieuses.length, "dossier", "dossiers")} · hors reste à payer` : "Aucun litige"}
        />
      </div>

      {/* 2. Carte héros + graphique */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <HeroCard
          index={5}
          className="lg:col-span-4"
          eyebrow="Reste à payer"
          title="Dettes en cours, hors litiges, par devise"
          lines={loadError ? [] : lines(enCours)}
          emptyLabel={loadError ? "Indisponible" : "Rien à payer"}
          footer={nextDue ? `Prochaine échéance le ${fmtDate(nextDue.dateEcheance)} · ${nextDue.fournisseurNom}` : late.length > 0 ? "Toutes les dettes en cours sont échues" : "Aucune échéance à venir"}
        >
          {items.length > 0 && (
            <HeroProgress
              percent={repaidRate}
              left={`${remboursees.length} sur ${items.length} ${plural(items.length, "dette remboursée", "dettes remboursées")}`}
              right={`${repaidRate} %`}
            />
          )}
        </HeroCard>
        <ChartPanel
          index={6}
          className="lg:col-span-8"
          title="À payer par mois d'échéance"
          subtitle="Dettes en cours, par mois"
          chart={initialData?.chart ?? null}
          emptyTitle="Aucune échéance à afficher"
          emptyHint="Le graphique montre, mois par mois, l'argent que vous devez encore à vos fournisseurs."
          outsideNote={(n) => `${n} ${plural(n, "dette a son", "dettes ont leur")} échéance hors de la période de l'exercice et ${plural(n, "n'apparaît", "n'apparaissent")} pas ici (elles restent dans le reste à payer).`}
        />
      </div>

      {/* 3. Détail : liste des dettes en cartes */}
      <Panel
        index={7}
        title="Toutes les dettes"
        subtitle="La plus récente en premier. Touchez une carte pour voir le détail."
        
      >
        {loadError ? (
          <LoadError icon={<BoxIconLine />} what="les dettes" />
        ) : items.length === 0 ? (
          <Empty icon={<BoxIconLine />} title="Aucune dette" hint="Enregistrez une dette dès que vous empruntez ou achetez à crédit." action={addButton} />
        ) : (
          <>
            <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <SearchField id="det-recherche" label="Rechercher une dette" value={query} onChange={setQuery} placeholder="Fournisseur, objet ou référence" />
              <Segmented<Filter> value={filter} onChange={setFilter} options={filterOptions.filter((o) => o.value === "ALL" || o.count > 0)} />
            </div>
            {visible.length === 0 ? (
              <Empty
                icon={<BoxIconLine />}
                title="Aucune dette ne correspond"
                hint="Changez de filtre ou de recherche."
                action={
                  <button type="button" onClick={() => { setFilter("ALL"); setQuery(""); }} className="text-sm text-brand-600 hover:underline dark:text-brand-300">
                    Tout afficher
                  </button>
                }
              />
            ) : (
              <ul className={list.grid}>
                {paged.slice.map((item) => (
                  <li key={item._id} className={list.card}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={item.fournisseurNom} />
                        <div className="min-w-0">
                          <button type="button" onClick={() => setDetail(item)} className={cx(list.title, list.stretched, "block max-w-full text-left")}>
                            {item.fournisseurNom}
                          </button>
                          <p className={list.sub}>{item.designation}</p>
                        </div>
                      </div>
                      <div className="relative z-10 -mr-1 -mt-1">
                        <ActionMenu
                          label={`Actions pour la dette ${item.reference}`}
                          items={[
                            { label: "Voir le détail", onClick: () => setDetail(item) },
                            { label: "Appeler le fournisseur", href: `tel:${item.fournisseurTel}`, hidden: !item.fournisseurTel },
                            { label: "Marquer comme remboursée", onClick: () => askRepay(item), hidden: role !== "TENANT" || item.status !== "EN_COURS" },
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
                ))}
              </ul>
            )}
            <Pager page={paged.page} totalPages={paged.totalPages} onPage={paged.setPage} />
          </>
        )}
      </Panel>

      {/* Fiche d'une dette */}
      <Drawer isOpen={detail !== null} onClose={() => setDetail(null)} title={detail?.fournisseurNom ?? "Dette"} description={detail ? `Référence ${detail.reference}` : undefined}>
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
                { label: "Fournisseur", value: detail.fournisseurNom },
                { label: "Téléphone", value: detail.fournisseurTel, hidden: !detail.fournisseurTel },
                { label: "Objet de la dette", value: detail.designation },
                { label: "Date d'échéance", value: fmtDate(detail.dateEcheance) },
                { label: "Créée le", value: fmtDate(detail.dateCreation) },
                { label: "Boutique", value: initialData?.storeDesignation ?? "—" },
                { label: "Référence", value: detail.reference, mono: true },
                { label: "Description", value: detail.description, hidden: !detail.description },
              ]}
            />
            {role === "TENANT" && detail.status === "EN_COURS" && (
              <button type="button" onClick={() => askRepay(detail)} className={cx(pillButton.primary, "w-full justify-center px-5")}>
                <span className={pillButton.primaryIcon}>
                  <CheckLineIcon aria-hidden="true" />
                </span>
                Marquer comme remboursée
              </button>
            )}
          </div>
        )}
      </Drawer>

      <ConfirmDrawer
        isOpen={toRepay !== null}
        tone="brand"
        icon={<CheckLineIcon />}
        title="Marquer comme remboursée"
        description={toRepay ? `Vous avez payé ${toRepay.fournisseurNom} pour la dette ${toRepay.reference} ? Elle sortira du reste à payer et passera dans les dettes remboursées.` : ""}
        confirmLabel="Oui, elle est remboursée"
        error={actionError}
        loading={actionLoading}
        onCancel={() => setToRepay(null)}
        onConfirm={confirmRepay}
      />

      {/* Création en deux étapes */}
      <Drawer loading={loading} isOpen={open} onClose={() => setOpen(false)} title="Nouvelle dette" description="Enregistrez de l'argent que vous devez à un fournisseur.">
        <Steps current={step + 1} total={STEPS.length} title={STEPS[step].title} hint={STEPS[step].hint} />
        {step === 0 && (
          <div className="space-y-4">
            <div>
              <Label htmlFor="det-fournisseur">Nom du fournisseur *</Label>
              <Input id="det-fournisseur" required value={form.fournisseurNom} onChange={(e) => setForm({ ...form, fournisseurNom: e.target.value })} placeholder="Par exemple : Grossiste Kasongo" />
            </div>
            <div>
              <Label htmlFor="det-tel">Téléphone du fournisseur</Label>
              <Input id="det-tel" type="tel" autoComplete="off" value={form.fournisseurTel} onChange={(e) => setForm({ ...form, fournisseurTel: e.target.value })} placeholder="+243…" />
            </div>
            <div>
              <Label htmlFor="det-designation">Objet de la dette *</Label>
              <Input id="det-designation" required value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="Par exemple : marchandises achetées à crédit" />
            </div>
            <FormError message={message} />
            <StepButtons onNext={nextStep} nextLabel="Suivant" />
          </div>
        )}
        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="det-montant">Montant dû *</Label>
                <Input id="det-montant" type="number" min="0" step={0.01} required value={form.montant} onChange={(e) => setForm({ ...form, montant: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="det-devise">Devise *</Label>
                <select id="det-devise" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as Currency })} className={fieldClass}>
                  <option value="CDF">CDF (franc congolais)</option>
                  <option value="USD">USD (dollar)</option>
                </select>
              </div>
            </div>
            <div>
              <Label htmlFor="det-echeance">Date d&apos;échéance *</Label>
              <Input id="det-echeance" type="date" required value={form.dateEcheance} onChange={(e) => setForm({ ...form, dateEcheance: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="det-description">Description</Label>
              <textarea id="det-description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={textareaClass} />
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
