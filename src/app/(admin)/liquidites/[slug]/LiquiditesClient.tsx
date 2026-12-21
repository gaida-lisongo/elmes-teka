"use client";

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
import { ArrowDownIcon, ArrowUpIcon, CloseLineIcon, DollarLineIcon, ListIcon, PlusIcon } from "@/icons";
import type { ChartData } from "@/lib/argent/aggregate";
import { isCurrency, type Currency, formCurrency } from "@/lib/utils/money";

import { createLiquidite } from "@/actions/liquidites.actions";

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
} from "../_argent/kit";

/* ── Types locaux ─────────────────────────────────────────── */

type LiquiditeType = "ENTREE" | "SORTIE";
type LiquiditeStatus = "VALIDE" | "ANNULE";

interface ILiquiditeSerialized {
  _id: string;
  shopId: string;
  anneeId: string;
  agentId: string;
  libelle: string;
  montant: number;
  currency: string;
  type: LiquiditeType;
  reference: string;
  dateOperation: string;
  status: LiquiditeStatus;
  description?: string;
  createdAt: string;
}

interface LiquiditesData {
  items: ILiquiditeSerialized[];
  anneeLabel?: string;
  storeDesignation?: string;
  chart?: ChartData;
}

type Filter = "ALL" | LiquiditeType | "ANNULE";

const TYPE_LABEL: Record<LiquiditeType, string> = { ENTREE: "Entrée", SORTIE: "Sortie" };

const STEPS = [
  { title: "Nature de l'opération", hint: "De l'argent qui entre ou qui sort, et pour quoi ?" },
  { title: "Montant et date", hint: "Combien, dans quelle devise, et quel jour ?" },
];

/* ── Composant ────────────────────────────────────────────── */

export default function LiquiditesClient({
  shopId,
  anneeId,
  slug,
  initialData,
}: {
  shopId: string;
  anneeId: string;
  slug: string;
  initialData: LiquiditesData | null;
  role: "TENANT" | "SALER";
}) {
  const router = useRouter();
  const { preference } = useCurrency();
  const makeForm = () => ({
    libelle: "",
    type: "ENTREE" as LiquiditeType,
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
  const [detail, setDetail] = useState<ILiquiditeSerialized | null>(null);

  const loadError = initialData === null;
  const items: ILiquiditeSerialized[] = useMemo(() => initialData?.items ?? [], [initialData]);

  /* Totaux : opérations VALIDÉES uniquement, une ligne par devise (MoneyFigure ne mélange jamais USD et CDF). */
  const valid = items.filter((i) => i.status === "VALIDE");
  const annulees = items.length - valid.length;
  const entreeLines = valid.filter((i) => i.type === "ENTREE").map((i) => ({ amount: i.montant, currency: i.currency }));
  const sortieLines = valid.filter((i) => i.type === "SORTIE").map((i) => ({ amount: i.montant, currency: i.currency }));
  const soldeLines = [...entreeLines, ...sortieLines.map((l) => ({ ...l, amount: -l.amount }))];
  const lastOp = valid.reduce<ILiquiditeSerialized | null>((acc, i) => (!acc || i.dateOperation > acc.dateOperation ? i : acc), null);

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
      const result = await createLiquidite({ ...form, montant, shopId, anneeId });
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
          { label: "Liquidités", href: `/liquidites/${slug}` },
          { label: `Exercice ${initialData?.anneeLabel ?? slug}` },
        ]}
        title="Liquidités"
        subtitle={`L'argent qui entre et qui sort de la caisse${initialData?.storeDesignation ? ` · ${initialData.storeDesignation}` : ""}.`}
        actions={addButton}
      />

      {/* 1. Résumé : chiffres clés */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          index={1}
          icon={<ArrowDownIcon />}
          iconColor="success"
          label="Entrées validées"
          value={loadError ? "—" : <MoneyFigure lines={entreeLines} emptyLabel="Aucune entrée" />}
          hint={loadError ? undefined : `${entreeLines.length} ${plural(entreeLines.length, "entrée", "entrées")}`}
        />
        <StatCard
          index={2}
          icon={<ArrowUpIcon />}
          iconColor="error"
          label="Sorties validées"
          value={loadError ? "—" : <MoneyFigure lines={sortieLines} emptyLabel="Aucune sortie" />}
          hint={loadError ? undefined : `${sortieLines.length} ${plural(sortieLines.length, "sortie", "sorties")}`}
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
          value={loadError ? "—" : annulees.toLocaleString("fr-FR")}
          hint={loadError ? undefined : "Exclues de tous les totaux"}
        />
      </div>

      {/* 2. Carte héros + graphique */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <HeroCard
          index={5}
          className="lg:col-span-4"
          eyebrow="Solde de trésorerie"
          title="Entrées validées moins sorties validées, par devise"
          lines={loadError ? [] : soldeLines}
          emptyLabel={loadError ? "Indisponible" : "Aucun mouvement"}
          footer={lastOp ? `Dernière opération le ${fmtDate(lastOp.dateOperation)}` : "Aucune opération validée pour l'instant"}
        >
          <HeroTiles
            tiles={[
              { label: "Entrées", lines: entreeLines, emptyLabel: "Aucune" },
              { label: "Sorties", lines: sortieLines, emptyLabel: "Aucune" },
            ]}
          />
        </HeroCard>
        <ChartPanel
          index={6}
          className="lg:col-span-8"
          title="Entrées et sorties par mois"
          subtitle="Opérations validées, par mois"
          chart={initialData?.chart ?? null}
          emptyTitle="Aucun mouvement à afficher"
          emptyHint="Le graphique se remplit dès qu'une entrée ou une sortie est enregistrée sur l'exercice."
          outsideNote={(n) => `${n} ${plural(n, "opération datée", "opérations datées")} hors de la période de l'exercice ${plural(n, "n'apparaît", "n'apparaissent")} pas sur le graphique (elles restent comptées dans les totaux).`}
        />
      </div>

      {/* 3. Détail : liste des opérations en cartes */}
      <Panel
        index={7}
        title="Opérations de trésorerie"
        subtitle="La plus récente en premier. Touchez une carte pour voir le détail."
        
      >
        {loadError ? (
          <LoadError icon={<DollarLineIcon />} what="les opérations" />
        ) : items.length === 0 ? (
          <Empty icon={<DollarLineIcon />} title="Aucune opération de trésorerie" hint="Enregistrez chaque entrée ou sortie d'argent pour suivre votre solde." action={addButton} />
        ) : (
          <>
            <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <SearchField id="liq-recherche" label="Rechercher une opération" value={query} onChange={setQuery} placeholder="Libellé ou référence" />
              <Segmented<Filter>
              value={filter}
              onChange={setFilter}
              options={[
                { value: "ALL", label: "Toutes", count: items.length },
                { value: "ENTREE", label: "Entrées", count: items.filter((i) => i.type === "ENTREE").length },
                { value: "SORTIE", label: "Sorties", count: items.filter((i) => i.type === "SORTIE").length },
                ...(annulees > 0 ? [{ value: "ANNULE" as Filter, label: "Annulées", count: annulees }] : []),
              ]}
            />
            </div>
            {visible.length === 0 ? (
              <Empty
                icon={<DollarLineIcon />}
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
                  const entree = item.type === "ENTREE";
                  const cancelled = item.status === "ANNULE";
                  return (
                    <li key={item._id} className={list.card}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full [&_svg]:h-4 [&_svg]:w-4", entree ? "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400" : "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-400")}>
                            {entree ? <ArrowDownIcon aria-hidden="true" /> : <ArrowUpIcon aria-hidden="true" />}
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
                          {entree ? "+" : "−"}
                          {isCurrency(item.currency) ? <Money amount={item.montant} currency={item.currency} /> : `${item.montant} ${item.currency}`}
                        </p>
                        {cancelled ? <StatusPill tone="neutral">Annulée</StatusPill> : <StatusPill tone={entree ? "success" : "error"}>{TYPE_LABEL[item.type]}</StatusPill>}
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

      {/* Fiche d'une opération */}
      <Drawer isOpen={detail !== null} onClose={() => setDetail(null)} title={detail?.libelle ?? "Opération"} description={detail ? `Référence ${detail.reference}` : undefined}>
        {detail && (
          <div className="space-y-4">
            <DetailFigure
              label={detail.type === "ENTREE" ? "Entrée d'argent" : "Sortie d'argent"}
              note={<StatusPill tone={detail.status === "VALIDE" ? "success" : "neutral"}>{detail.status === "VALIDE" ? "Validée" : "Annulée : hors des totaux"}</StatusPill>}
            >
              {detail.type === "ENTREE" ? "+" : "−"}
              {isCurrency(detail.currency) ? <Money amount={detail.montant} currency={detail.currency} /> : `${detail.montant} ${detail.currency}`}
            </DetailFigure>
            <DetailList
              rows={[
                { label: "Date de l'opération", value: fmtDate(detail.dateOperation) },
                { label: "Boutique", value: initialData?.storeDesignation ?? "—" },
                { label: "Référence", value: detail.reference, mono: true },
                { label: "Description", value: detail.description, hidden: !detail.description },
                { label: "Enregistrée le", value: fmtDate(detail.createdAt) },
              ]}
            />
          </div>
        )}
      </Drawer>

      {/* Création en deux étapes */}
      <Drawer loading={loading} isOpen={open} onClose={() => setOpen(false)} title="Nouvelle opération" description="Enregistrez une entrée ou une sortie d'argent.">
        <Steps current={step + 1} total={STEPS.length} title={STEPS[step].title} hint={STEPS[step].hint} />
        {step === 0 && (
          <div className="space-y-4">
            <ChoiceCards<LiquiditeType>
              name="Type d'opération"
              value={form.type}
              onChange={(type) => setForm({ ...form, type })}
              options={[
                { value: "ENTREE", label: "Entrée d'argent", hint: "Vente, encaissement, apport…" },
                { value: "SORTIE", label: "Sortie d'argent", hint: "Paiement, achat, retrait…" },
              ]}
            />
            <div>
              <Label htmlFor="liq-libelle">Libellé *</Label>
              <Input id="liq-libelle" required value={form.libelle} onChange={(e) => setForm({ ...form, libelle: e.target.value })} placeholder="Par exemple : vente du jour" />
            </div>
            <div>
              <Label htmlFor="liq-description">Description</Label>
              <textarea id="liq-description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={textareaClass} />
            </div>
            <FormError message={message} />
            <StepButtons onNext={nextStep} nextLabel="Suivant" />
          </div>
        )}
        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="liq-montant">Montant *</Label>
                <Input id="liq-montant" type="number" min="0" step={0.01} required value={form.montant} onChange={(e) => setForm({ ...form, montant: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="liq-devise">Devise *</Label>
                <select id="liq-devise" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as Currency })} className={fieldClass}>
                  <option value="CDF">CDF (franc congolais)</option>
                  <option value="USD">USD (dollar)</option>
                </select>
              </div>
            </div>
            <div>
              <Label htmlFor="liq-date">Date de l&apos;opération *</Label>
              <Input id="liq-date" type="date" required value={form.dateOperation} onChange={(e) => setForm({ ...form, dateOperation: e.target.value })} />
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
