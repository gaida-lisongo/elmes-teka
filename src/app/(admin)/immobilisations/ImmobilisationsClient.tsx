"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import ActionMenu from "@/components/console/ActionMenu";
import StatCard from "@/components/console/StatCard";
import { Empty, PageHeader, Panel, ProgressLine, Segmented, StatusPill, cx, list, pillButton, type Tone } from "@/components/console/ui";
import Money from "@/components/common/Money";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { Drawer } from "@/components/ui/drawer";
import { useCurrency } from "@/context/CurrencyContext";
import { BoxCubeIcon, CalenderIcon, CheckCircleIcon, CloseLineIcon, PlusIcon, TimeIcon } from "@/icons";
import type { ChartData } from "@/lib/argent/aggregate";
import { formCurrency } from "@/lib/utils/money";

import { createImmobilisation, updateImmobilisation, deleteImmobilisation } from "@/actions/immobilisations.actions";

import {
  ChartPanel,
  ConfirmDrawer,
  DetailFigure,
  DetailList,
  FormError,
  HeroCard,
  HeroTiles,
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
} from "../liquidites/_argent/kit";

/* ── Types locaux ─────────────────────────────────────────── */

type ImmobilisationCategorie = "MOBILIER" | "MATERIEL" | "VEHICULE" | "IMMEUBLE" | "AUTRE";
type ImmobilisationStatus = "ACTIF" | "CEDE" | "AMORTI";

interface IImmobilisationSerialized {
  _id: string;
  shopId: string;
  anneeId: string;
  designation: string;
  categorie: ImmobilisationCategorie;
  valeurAchat: number;
  dureeVieAns: number;
  valeurNette: number;
  currency: "USD" | "CDF";
  dateAcquisition: string;
  reference: string;
  status: ImmobilisationStatus;
  description?: string;
  createdAt: string;
}

const CATEGORIES: ImmobilisationCategorie[] = ["MATERIEL", "MOBILIER", "VEHICULE", "IMMEUBLE", "AUTRE"];
const CATEGORIE_LABEL: Record<ImmobilisationCategorie, string> = {
  MOBILIER: "Mobilier",
  MATERIEL: "Matériel",
  VEHICULE: "Véhicule",
  IMMEUBLE: "Immeuble",
  AUTRE: "Autre",
};

const STATUSES: ImmobilisationStatus[] = ["ACTIF", "CEDE", "AMORTI"];
const STATUS_LABEL: Record<ImmobilisationStatus, string> = { ACTIF: "Actif", CEDE: "Cédé", AMORTI: "Amorti" };
const STATUS_TONE: Record<ImmobilisationStatus, Tone> = { ACTIF: "success", CEDE: "warning", AMORTI: "neutral" };

const STEPS = [
  { title: "Informations générales", hint: "Quel bien avez-vous acquis ?" },
  { title: "Détails financiers", hint: "Combien a-t-il coûté, sur combien d'années le compter ?" },
];

type Filter = "ALL" | ImmobilisationStatus;

/* ── Composant ────────────────────────────────────────────── */

export default function ImmobilisationsClient({
  shopId,
  anneeId,
  slug,
  initialData,
  chart,
}: {
  shopId: string;
  anneeId: string;
  slug: string | null;
  exerciceLabel: string | null;
  initialData: IImmobilisationSerialized[] | null;
  chart: ChartData | null;
}) {
  const router = useRouter();
  const { preference } = useCurrency();
  const makeForm = () => ({
    designation: "",
    categorie: "MATERIEL" as ImmobilisationCategorie,
    valeurAchat: "",
    currency: formCurrency(preference),
    dureeVieAns: "1",
    dateAcquisition: new Date().toISOString().split("T")[0],
    description: "",
    status: "ACTIF" as ImmobilisationStatus,
  });

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(makeForm);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [categorie, setCategorie] = useState<"" | ImmobilisationCategorie>("");
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<IImmobilisationSerialized | null>(null);
  const [toDelete, setToDelete] = useState<IImmobilisationSerialized | null>(null);
  const [actionError, setActionError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const noExercice = !anneeId;
  const loadError = !noExercice && initialData === null;
  const items: IImmobilisationSerialized[] = useMemo(() => initialData ?? [], [initialData]);

  /* Valeurs affichées telles que calculées par getImmobilisations (valeur nette), biens ACTIFS uniquement, par devise. */
  const actifs = items.filter((i) => i.status === "ACTIF");
  const cedes = items.filter((i) => i.status === "CEDE");
  const amortis = items.filter((i) => i.status === "AMORTI");
  const netteLines = actifs.map((i) => ({ amount: i.valeurNette, currency: i.currency }));
  const achatLines = actifs.map((i) => ({ amount: i.valeurAchat, currency: i.currency }));
  const amortLines = actifs.map((i) => ({ amount: i.valeurAchat - i.valeurNette, currency: i.currency }));

  const q = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      items.filter(
        (i) =>
          (filter === "ALL" || i.status === filter) &&
          (!categorie || i.categorie === categorie) &&
          (!q || i.designation.toLowerCase().includes(q) || i.reference.toLowerCase().includes(q)),
      ),
    [items, filter, categorie, q],
  );
  const paged = usePaged(visible, `${filter}|${categorie}|${q}`);

  const openCreate = () => {
    setEditingId(null);
    setForm(makeForm());
    setMessage("");
    setStep(0);
    setOpen(true);
  };

  const openEdit = (item: IImmobilisationSerialized) => {
    setDetail(null);
    setEditingId(item._id);
    setForm({
      designation: item.designation,
      categorie: item.categorie,
      valeurAchat: String(item.valeurAchat),
      currency: item.currency ?? "CDF",
      dureeVieAns: String(item.dureeVieAns),
      dateAcquisition: item.dateAcquisition.split("T")[0],
      description: item.description ?? "",
      status: item.status,
    });
    setMessage("");
    setStep(0);
    setOpen(true);
  };

  const nextStep = () => {
    if (!form.designation.trim()) {
      setMessage("Indiquez le nom du bien (par exemple : ordinateur portable).");
      return;
    }
    setMessage("");
    setStep(1);
  };

  const submit = async () => {
    if (!form.designation.trim()) {
      setStep(0);
      setMessage("Indiquez le nom du bien (par exemple : ordinateur portable).");
      return;
    }
    const valeurAchat = Number(form.valeurAchat.replace(",", "."));
    const dureeVieAns = Number(form.dureeVieAns);
    if (!Number.isFinite(valeurAchat) || valeurAchat <= 0) {
      setMessage("La valeur d'achat doit être supérieure à 0.");
      return;
    }
    if (!Number.isInteger(dureeVieAns) || dureeVieAns < 1) {
      setMessage("La durée de vie doit être d'au moins 1 an, en nombre entier.");
      return;
    }
    if (!form.dateAcquisition) {
      setMessage("Indiquez la date d'acquisition.");
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const payload = {
        designation: form.designation,
        categorie: form.categorie,
        valeurAchat,
        currency: form.currency,
        dureeVieAns,
        dateAcquisition: form.dateAcquisition,
        description: form.description,
        status: form.status,
      };
      const result = editingId ? await updateImmobilisation(editingId, payload) : await createImmobilisation({ ...payload, shopId, anneeId });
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

  const askDelete = (item: IImmobilisationSerialized) => {
    setActionError("");
    setDetail(null);
    setToDelete(item);
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setActionLoading(true);
    setActionError("");
    try {
      const result = await deleteImmobilisation(toDelete._id);
      if (!result.success) {
        setActionError(result.message);
        return;
      }
      setToDelete(null);
      router.refresh();
    } catch {
      setActionError("Une erreur inattendue s'est produite.");
    } finally {
      setActionLoading(false);
    }
  };

  const addButton = (
    <button type="button" onClick={openCreate} className={pillButton.primary}>
      <span className={pillButton.primaryIcon}>
        <PlusIcon aria-hidden="true" />
      </span>
      Ajouter un bien
    </button>
  );

  const netPercent = (i: IImmobilisationSerialized) => (i.valeurAchat > 0 ? (i.valeurNette / i.valeurAchat) * 100 : 0);

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        crumbs={[
          { label: "Tableau de bord", href: "/dashboard" },
          { label: "Argent" },
          { label: "Immobilisations", href: slug ? `/immobilisations?exercice=${encodeURIComponent(slug)}` : "/immobilisations" },
          ...(slug ? [{ label: `Exercice ${slug}` }] : []),
        ]}
        title="Immobilisations"
        subtitle="Les biens durables de l'entreprise : matériel, mobilier, véhicules, immeubles."
        actions={noExercice ? undefined : addButton}
      />

      {noExercice ? (
        <Panel index={1}>
          <Empty
            icon={<CalenderIcon />}
            title="Aucun exercice"
            hint="Créez un exercice pour pouvoir enregistrer vos biens."
            action={
              <Link href="/annees" className={pillButton.primary}>
                <span className={pillButton.primaryIcon}>
                  <PlusIcon aria-hidden="true" />
                </span>
                Créer un exercice
              </Link>
            }
          />
        </Panel>
      ) : (
        <>
          {/* 1. Résumé : chiffres clés */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard index={1} icon={<BoxCubeIcon />} label="Biens enregistrés" value={loadError ? "—" : items.length.toLocaleString("fr-FR")} hint={loadError ? undefined : "Sur cet exercice"} />
            <StatCard index={2} icon={<CheckCircleIcon />} iconColor="success" label="Biens actifs" value={loadError ? "—" : actifs.length.toLocaleString("fr-FR")} hint={loadError ? undefined : "Comptés dans la valeur nette"} />
            <StatCard index={3} icon={<CloseLineIcon />} iconColor="warning" label="Biens cédés" value={loadError ? "—" : cedes.length.toLocaleString("fr-FR")} hint={loadError ? undefined : "Vendus ou donnés"} />
            <StatCard index={4} icon={<TimeIcon />} label="Biens amortis" value={loadError ? "—" : amortis.length.toLocaleString("fr-FR")} hint={loadError ? undefined : "Marqués comme amortis"} />
          </div>

          {/* 2. Carte héros + graphique */}
          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
            <HeroCard
              index={5}
              className="lg:col-span-4"
              eyebrow="Valeur nette des biens actifs"
              title="Valeur d'achat moins amortissement à ce jour, par devise"
              lines={loadError ? [] : netteLines}
              emptyLabel={loadError ? "Indisponible" : "Aucun bien actif"}
              footer={`${actifs.length} ${plural(actifs.length, "bien actif", "biens actifs")} · amortissement linéaire sur la durée de vie`}
            >
              <HeroTiles
                tiles={[
                  { label: "Valeur d'achat", lines: achatLines, emptyLabel: "Aucune" },
                  { label: "Amortissement cumulé", lines: amortLines, emptyLabel: "Aucun" },
                ]}
              />
            </HeroCard>
            <ChartPanel
              index={6}
              className="lg:col-span-8"
              title="Valeur nette par catégorie"
              subtitle="Biens actifs, par catégorie"
              chart={chart}
              emptyTitle="Aucun bien actif à répartir"
              emptyHint="Le graphique montre la valeur nette de vos biens actifs, catégorie par catégorie."
            />
          </div>

          {/* 3. Détail : liste des biens en cartes */}
          <Panel
            index={7}
            title="Tous les biens"
            subtitle="Touchez une carte pour voir la fiche du bien."
            
          >
            {loadError ? (
              <LoadError icon={<BoxCubeIcon />} what="les biens" />
            ) : items.length === 0 ? (
              <Empty icon={<BoxCubeIcon />} title="Aucun bien enregistré" hint="Ajoutez le matériel, le mobilier ou les véhicules qui servent durablement à votre activité." action={addButton} />
            ) : (
              <>
                <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <SearchField id="imm-recherche" label="Rechercher un bien" value={query} onChange={setQuery} placeholder="Nom du bien ou référence" />
                  <label htmlFor="imm-filtre-categorie" className="sr-only">
                    Catégorie
                  </label>
                  <select id="imm-filtre-categorie" value={categorie} onChange={(e) => setCategorie(e.target.value as "" | ImmobilisationCategorie)} className={cx(fieldClass, "rounded-full sm:w-52")}>
                    <option value="">Toutes les catégories</option>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORIE_LABEL[c]}
                      </option>
                    ))}
                  </select>
                  </div>
                  <Segmented<Filter>
                  value={filter}
                  onChange={setFilter}
                  options={[
                    { value: "ALL", label: "Tous", count: items.length },
                    ...STATUSES.map((s) => ({ value: s as Filter, label: `${STATUS_LABEL[s]}s`, count: items.filter((i) => i.status === s).length })).filter((o) => o.count > 0),
                  ]}
                />
                </div>
                {visible.length === 0 ? (
                  <Empty
                    icon={<BoxCubeIcon />}
                    title="Aucun bien ne correspond"
                    hint="Changez de filtre, de catégorie ou de recherche."
                    action={
                      <button type="button" onClick={() => { setFilter("ALL"); setCategorie(""); setQuery(""); }} className="text-sm text-brand-600 hover:underline dark:text-brand-300">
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
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-400/15 dark:text-brand-300 [&_svg]:h-4 [&_svg]:w-4">
                              <BoxCubeIcon aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <button type="button" onClick={() => setDetail(item)} className={cx(list.title, list.stretched, "block max-w-full text-left")}>
                                {item.designation}
                              </button>
                              <p className={list.sub}>
                                {CATEGORIE_LABEL[item.categorie] ?? item.categorie} · {item.dureeVieAns} {plural(item.dureeVieAns, "an", "ans")}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10 -mr-1 -mt-1">
                            <ActionMenu
                              label={`Actions pour ${item.designation}`}
                              items={[
                                { label: "Voir la fiche", onClick: () => setDetail(item) },
                                { label: "Modifier", onClick: () => openEdit(item) },
                                { label: "Supprimer", onClick: () => askDelete(item), danger: true },
                              ]}
                            />
                          </div>
                        </div>
                        <div className="mt-4 flex items-end justify-between gap-3">
                          <div className="min-w-0">
                            <p className={list.meta}>Valeur nette</p>
                            <p className={cx(list.amount, "mt-1")}>
                              <Money amount={item.valeurNette} currency={item.currency ?? "CDF"} />
                            </p>
                          </div>
                          <StatusPill tone={STATUS_TONE[item.status]}>{STATUS_LABEL[item.status]}</StatusPill>
                        </div>
                        <div className="mt-3">
                          <ProgressLine percent={netPercent(item)} />
                        </div>
                        <p className={cx(list.meta, "mt-2")}>
                          Acheté <Money amount={item.valeurAchat} currency={item.currency ?? "CDF"} /> le {fmtDate(item.dateAcquisition)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
                <Pager page={paged.page} totalPages={paged.totalPages} onPage={paged.setPage} />
              </>
            )}
          </Panel>
        </>
      )}

      {/* Fiche d'un bien */}
      <Drawer isOpen={detail !== null} onClose={() => setDetail(null)} title={detail?.designation ?? "Bien"} description={detail ? `Référence ${detail.reference}` : undefined}>
        {detail && (
          <div className="space-y-4">
            <DetailFigure label="Valeur nette à ce jour" note={<StatusPill tone={STATUS_TONE[detail.status]}>{STATUS_LABEL[detail.status]}</StatusPill>}>
              <Money amount={detail.valeurNette} currency={detail.currency ?? "CDF"} />
            </DetailFigure>
            <div>
              <ProgressLine percent={netPercent(detail)} />
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Part de la valeur d&apos;achat qui reste à amortir</p>
            </div>
            <DetailList
              rows={[
                { label: "Catégorie", value: CATEGORIE_LABEL[detail.categorie] ?? detail.categorie },
                { label: "Valeur d'achat", value: <Money amount={detail.valeurAchat} currency={detail.currency ?? "CDF"} /> },
                { label: "Amortissement cumulé", value: <Money amount={detail.valeurAchat - detail.valeurNette} currency={detail.currency ?? "CDF"} /> },
                { label: "Durée de vie", value: `${detail.dureeVieAns} ${plural(detail.dureeVieAns, "an", "ans")}` },
                { label: "Date d'acquisition", value: fmtDate(detail.dateAcquisition) },
                { label: "Référence", value: detail.reference, mono: true },
                { label: "Description", value: detail.description, hidden: !detail.description },
              ]}
            />
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" onClick={() => openEdit(detail)} className={cx(pillButton.ghost, "flex-1 justify-center")}>
                Modifier
              </button>
              <button type="button" onClick={() => askDelete(detail)} className="inline-flex h-11 flex-1 items-center justify-center rounded-full px-5 text-sm text-error-600 ring-1 ring-error-200 transition hover:bg-error-50 dark:text-error-400 dark:ring-error-500/30 dark:hover:bg-error-500/10">
                Supprimer
              </button>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDrawer
        isOpen={toDelete !== null}
        title="Supprimer ce bien"
        description={toDelete ? `Le bien « ${toDelete.designation} » (${toDelete.reference}) sera supprimé définitivement. Cette action ne peut pas être annulée.` : ""}
        confirmLabel="Supprimer définitivement"
        error={actionError}
        loading={actionLoading}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />

      {/* Création / modification en deux étapes */}
      <Drawer
        loading={loading}
        isOpen={open}
        onClose={() => setOpen(false)}
        title={editingId ? "Modifier le bien" : "Nouveau bien"}
        description={editingId ? "Corrigez les informations du bien." : "Enregistrez un bien qui sert durablement à votre activité."}
      >
        <Steps current={step + 1} total={STEPS.length} title={STEPS[step].title} hint={STEPS[step].hint} />
        {step === 0 && (
          <div className="space-y-4">
            <div>
              <Label htmlFor="imm-designation">Nom du bien *</Label>
              <Input id="imm-designation" required value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="Par exemple : ordinateur portable" />
            </div>
            <div>
              <Label htmlFor="imm-categorie">Catégorie *</Label>
              <select id="imm-categorie" value={form.categorie} onChange={(e) => setForm({ ...form, categorie: e.target.value as ImmobilisationCategorie })} className={fieldClass}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORIE_LABEL[c]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="imm-description">Description</Label>
              <textarea id="imm-description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={textareaClass} />
            </div>
            {editingId && (
              <div>
                <Label htmlFor="imm-statut">Statut</Label>
                <select id="imm-statut" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ImmobilisationStatus })} className={fieldClass}>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <FormError message={message} />
            <StepButtons onNext={nextStep} nextLabel="Suivant" />
          </div>
        )}
        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="imm-valeur">Valeur d&apos;achat *</Label>
                <Input id="imm-valeur" type="number" min="0" step={0.01} required value={form.valeurAchat} onChange={(e) => setForm({ ...form, valeurAchat: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="imm-currency">Devise *</Label>
                <select id="imm-currency" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value === "USD" ? "USD" : "CDF" })} className={fieldClass}>
                  <option value="CDF">CDF (franc congolais)</option>
                  <option value="USD">USD (dollar)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="imm-duree">Durée de vie (ans) *</Label>
                <Input id="imm-duree" type="number" min="1" step={1} required value={form.dureeVieAns} onChange={(e) => setForm({ ...form, dureeVieAns: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="imm-date">Date d&apos;acquisition *</Label>
                <Input id="imm-date" type="date" required value={form.dateAcquisition} onChange={(e) => setForm({ ...form, dateAcquisition: e.target.value })} />
              </div>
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
