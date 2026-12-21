"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import ActionMenu from "@/components/console/ActionMenu";
import MoneyFigure from "@/components/console/MoneyFigure";
import StatCard from "@/components/console/StatCard";
import { Empty, PageHeader, Panel, Segmented, StatusPill, cx, list, pillButton } from "@/components/console/ui";
import Money from "@/components/common/Money";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { Drawer } from "@/components/ui/drawer";
import { useCurrency } from "@/context/CurrencyContext";
import { ArrowDownIcon, ArrowUpIcon, CalenderIcon, CloseLineIcon, FolderIcon, ListIcon, PlusIcon } from "@/icons";
import type { ChartData } from "@/lib/argent/aggregate";
import { isCurrency, type Currency, formCurrency } from "@/lib/utils/money";

import { createFonds } from "@/actions/fonds.actions";

import {
  ChartPanel,
  ChoiceCards,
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

type Filter = "ALL" | FondsType | "ANNULE";

const TYPE_LABEL: Record<FondsType, string> = { APPORT: "Apport", RETRAIT: "Retrait" };

const STEPS = [
  { title: "Nature de l'opération", hint: "Mettez-vous de l'argent dans l'entreprise, ou en retirez-vous ?" },
  { title: "Montant et date", hint: "Combien, dans quelle devise, et quel jour ?" },
];

/* ── Composant ────────────────────────────────────────────── */

export default function FondsClient({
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
  initialData: IFondsSerialized[] | null;
  chart: ChartData | null;
}) {
  const router = useRouter();
  const { preference } = useCurrency();
  const makeForm = () => ({
    libelle: "",
    type: "APPORT" as FondsType,
    montant: "",
    currency: formCurrency(preference),
    dateOperation: new Date().toISOString().split("T")[0],
    description: "",
  });

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(makeForm);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<IFondsSerialized | null>(null);

  const noExercice = !anneeId;
  const loadError = !noExercice && initialData === null;
  const items: IFondsSerialized[] = useMemo(() => initialData ?? [], [initialData]);

  /* Totaux : opérations VALIDÉES uniquement, une ligne par devise. */
  const valid = items.filter((i) => i.status === "VALIDE");
  const annules = items.length - valid.length;
  const apportLines = valid.filter((i) => i.type === "APPORT").map((i) => ({ amount: i.montant, currency: i.currency }));
  const retraitLines = valid.filter((i) => i.type === "RETRAIT").map((i) => ({ amount: i.montant, currency: i.currency }));
  const soldeLines = [...apportLines, ...retraitLines.map((l) => ({ ...l, amount: -l.amount }))];
  const lastOp = valid.reduce<IFondsSerialized | null>((acc, i) => (!acc || i.dateOperation > acc.dateOperation ? i : acc), null);

  const q = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      items.filter(
        (i) =>
          (filter === "ALL" || (filter === "ANNULE" ? i.status === "ANNULE" : i.type === filter)) &&
          (!q || i.libelle.toLowerCase().includes(q) || i.reference.toLowerCase().includes(q)),
      ),
    [items, filter, q],
  );
  const paged = usePaged(visible, `${filter}|${q}`);

  const openForm = () => {
    setForm(makeForm());
    setMessage("");
    setStep(0);
    setOpen(true);
  };

  const nextStep = () => {
    if (!form.libelle.trim()) {
      setMessage("Indiquez un libellé pour cette opération.");
      return;
    }
    setMessage("");
    setStep(1);
  };

  const submit = async () => {
    const montant = Number(form.montant.replace(",", "."));
    if (!form.libelle.trim()) {
      setStep(0);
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

  const addButton = (
    <button type="button" onClick={openForm} className={pillButton.primary}>
      <span className={pillButton.primaryIcon}>
        <PlusIcon aria-hidden="true" />
      </span>
      Ajouter une opération
    </button>
  );

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        crumbs={[
          { label: "Tableau de bord", href: "/dashboard" },
          { label: "Argent" },
          { label: "Fonds propres", href: slug ? `/fonds?exercice=${encodeURIComponent(slug)}` : "/fonds" },
          ...(slug ? [{ label: `Exercice ${slug}` }] : []),
        ]}
        title="Fonds propres"
        subtitle="L'argent que vous apportez dans l'entreprise ou que vous en retirez."
        actions={noExercice ? undefined : addButton}
      />

      {noExercice ? (
        <Panel index={1}>
          <Empty
            icon={<CalenderIcon />}
            title="Aucun exercice"
            hint="Créez un exercice pour pouvoir enregistrer vos apports et retraits."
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
            <StatCard
              index={1}
              icon={<ArrowDownIcon />}
              iconColor="success"
              label="Apports validés"
              value={loadError ? "—" : <MoneyFigure lines={apportLines} emptyLabel="Aucun apport" />}
              hint={loadError ? undefined : `${apportLines.length} ${plural(apportLines.length, "apport", "apports")}`}
            />
            <StatCard
              index={2}
              icon={<ArrowUpIcon />}
              iconColor="error"
              label="Retraits validés"
              value={loadError ? "—" : <MoneyFigure lines={retraitLines} emptyLabel="Aucun retrait" />}
              hint={loadError ? undefined : `${retraitLines.length} ${plural(retraitLines.length, "retrait", "retraits")}`}
            />
            <StatCard
              index={3}
              icon={<ListIcon />}
              label="Opérations validées"
              value={loadError ? "—" : valid.length.toLocaleString("fr-FR")}
              hint={loadError ? undefined : `Sur ${items.length} ${plural(items.length, "opération enregistrée", "opérations enregistrées")}`}
            />
            <StatCard
              index={4}
              icon={<CloseLineIcon />}
              iconColor="warning"
              label="Opérations annulées"
              value={loadError ? "—" : annules.toLocaleString("fr-FR")}
              hint={loadError ? undefined : "Exclues de tous les totaux"}
            />
          </div>

          {/* 2. Carte héros + graphique */}
          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
            <HeroCard
              index={5}
              className="lg:col-span-4"
              eyebrow="Fonds propres de l'exercice"
              title="Apports validés moins retraits validés, par devise"
              lines={loadError ? [] : soldeLines}
              emptyLabel={loadError ? "Indisponible" : "Aucun mouvement"}
              footer={lastOp ? `Dernière opération le ${fmtDate(lastOp.dateOperation)}` : "Aucune opération validée pour l'instant"}
            >
              <HeroTiles
                tiles={[
                  { label: "Apports", lines: apportLines, emptyLabel: "Aucun" },
                  { label: "Retraits", lines: retraitLines, emptyLabel: "Aucun" },
                ]}
              />
            </HeroCard>
            <ChartPanel
              index={6}
              className="lg:col-span-8"
              title="Apports et retraits par mois"
              subtitle="Opérations validées, par mois"
              chart={chart}
              emptyTitle="Aucun mouvement à afficher"
              emptyHint="Le graphique se remplit dès qu'un apport ou un retrait est enregistré sur l'exercice."
              outsideNote={(n) => `${n} ${plural(n, "opération datée", "opérations datées")} hors de la période de l'exercice ${plural(n, "n'apparaît", "n'apparaissent")} pas sur le graphique (elles restent comptées dans les totaux).`}
            />
          </div>

          {/* 3. Détail : liste des opérations en cartes */}
          <Panel
            index={7}
            title="Apports et retraits"
            subtitle="Touchez une carte pour voir le détail."
            
          >
            {loadError ? (
              <LoadError icon={<FolderIcon />} what="les apports et retraits" />
            ) : items.length === 0 ? (
              <Empty icon={<FolderIcon />} title="Aucun apport ni retrait" hint="Notez l'argent que vous mettez dans l'entreprise ou que vous en retirez." action={addButton} />
            ) : (
              <>
                <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <SearchField id="fon-recherche" label="Rechercher une opération" value={query} onChange={setQuery} placeholder="Libellé ou référence" />
                  <Segmented<Filter>
                  value={filter}
                  onChange={setFilter}
                  options={[
                    { value: "ALL", label: "Toutes", count: items.length },
                    { value: "APPORT", label: "Apports", count: items.filter((i) => i.type === "APPORT").length },
                    { value: "RETRAIT", label: "Retraits", count: items.filter((i) => i.type === "RETRAIT").length },
                    ...(annules > 0 ? [{ value: "ANNULE" as Filter, label: "Annulées", count: annules }] : []),
                  ]}
                />
                </div>
                {visible.length === 0 ? (
                  <Empty
                    icon={<FolderIcon />}
                    title="Aucune opération ne correspond"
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
                      const apport = item.type === "APPORT";
                      const cancelled = item.status === "ANNULE";
                      return (
                        <li key={item._id} className={list.card}>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <span className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full [&_svg]:h-4 [&_svg]:w-4", apport ? "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400" : "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-400")}>
                                {apport ? <ArrowDownIcon aria-hidden="true" /> : <ArrowUpIcon aria-hidden="true" />}
                              </span>
                              <div className="min-w-0">
                                <button type="button" onClick={() => setDetail(item)} className={cx(list.title, list.stretched, "block max-w-full text-left")}>
                                  {item.libelle}
                                </button>
                                <p className={list.sub}>{item.reference}</p>
                              </div>
                            </div>
                            <div className="relative z-10 -mr-1 -mt-1">
                              <ActionMenu label={`Actions pour ${item.libelle}`} items={[{ label: "Voir le détail", onClick: () => setDetail(item) }]} />
                            </div>
                          </div>
                          <div className="mt-4 flex items-end justify-between gap-3">
                            <p className={cx(list.amount, cancelled && "text-gray-400 line-through dark:text-gray-500")}>
                              {apport ? "+" : "−"}
                              {isCurrency(item.currency) ? <Money amount={item.montant} currency={item.currency} /> : `${item.montant} ${item.currency}`}
                            </p>
                            {cancelled ? <StatusPill tone="neutral">Annulé</StatusPill> : <StatusPill tone={apport ? "success" : "error"}>{TYPE_LABEL[item.type]}</StatusPill>}
                          </div>
                          <p className={cx(list.meta, "mt-3")}>Le {fmtDate(item.dateOperation)}</p>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <Pager page={paged.page} totalPages={paged.totalPages} onPage={paged.setPage} />
              </>
            )}
          </Panel>
        </>
      )}

      {/* Fiche d'une opération */}
      <Drawer isOpen={detail !== null} onClose={() => setDetail(null)} title={detail?.libelle ?? "Opération"} description={detail ? `Référence ${detail.reference}` : undefined}>
        {detail && (
          <div className="space-y-4">
            <DetailFigure
              label={detail.type === "APPORT" ? "Apport dans l'entreprise" : "Retrait de l'entreprise"}
              note={<StatusPill tone={detail.status === "VALIDE" ? "success" : "neutral"}>{detail.status === "VALIDE" ? "Validé" : "Annulé : hors des totaux"}</StatusPill>}
            >
              {detail.type === "APPORT" ? "+" : "−"}
              {isCurrency(detail.currency) ? <Money amount={detail.montant} currency={detail.currency} /> : `${detail.montant} ${detail.currency}`}
            </DetailFigure>
            <DetailList
              rows={[
                { label: "Date de l'opération", value: fmtDate(detail.dateOperation) },
                { label: "Référence", value: detail.reference, mono: true },
                { label: "Description", value: detail.description, hidden: !detail.description },
                { label: "Enregistrée le", value: fmtDate(detail.createdAt) },
              ]}
            />
          </div>
        )}
      </Drawer>

      {/* Création en deux étapes */}
      <Drawer loading={loading} isOpen={open} onClose={() => setOpen(false)} title="Nouvelle opération de fonds" description="Enregistrez un apport ou un retrait de fonds.">
        <Steps current={step + 1} total={STEPS.length} title={STEPS[step].title} hint={STEPS[step].hint} />
        {step === 0 && (
          <div className="space-y-4">
            <ChoiceCards<FondsType>
              name="Type d'opération"
              value={form.type}
              onChange={(type) => setForm({ ...form, type })}
              options={[
                { value: "APPORT", label: "Apport", hint: "J'ajoute de l'argent dans l'entreprise" },
                { value: "RETRAIT", label: "Retrait", hint: "Je retire de l'argent de l'entreprise" },
              ]}
            />
            <div>
              <Label htmlFor="fon-libelle">Libellé *</Label>
              <Input id="fon-libelle" required value={form.libelle} onChange={(e) => setForm({ ...form, libelle: e.target.value })} placeholder="Par exemple : apport de départ" />
            </div>
            <div>
              <Label htmlFor="fon-description">Description</Label>
              <textarea id="fon-description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={textareaClass} />
            </div>
            <FormError message={message} />
            <StepButtons onNext={nextStep} nextLabel="Suivant" />
          </div>
        )}
        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="fon-montant">Montant *</Label>
                <Input id="fon-montant" type="number" min="0" step={0.01} required value={form.montant} onChange={(e) => setForm({ ...form, montant: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="fon-devise">Devise *</Label>
                <select id="fon-devise" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as Currency })} className={fieldClass}>
                  <option value="CDF">CDF (franc congolais)</option>
                  <option value="USD">USD (dollar)</option>
                </select>
              </div>
            </div>
            <div>
              <Label htmlFor="fon-date">Date de l&apos;opération *</Label>
              <Input id="fon-date" type="date" required value={form.dateOperation} onChange={(e) => setForm({ ...form, dateOperation: e.target.value })} />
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
