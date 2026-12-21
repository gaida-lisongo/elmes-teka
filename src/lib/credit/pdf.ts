/*
 * Mise en page PDF du dossier de financement (pdfmake). Fonction pure : prend un `CreditDossier`
 * et renvoie le contenu structuré comme le modèle de l'IMF. Police Roboto (Unicode) ; les espaces fines/insécables d'Intl sont remplacées par une espace normale.
 */
import type { Content, TableCell } from "pdfmake/interfaces";
import type { CreditDossier } from "./analysis";

const CATEGORY_LABEL: Record<string, string> = {
  RENT: "Loyer", SALARY: "Salaires", UTILITIES: "Eau, électricité et internet", TRANSPORT: "Transport", TAX: "Taxes", OTHER: "Autres charges",
};
const STATUS_LABEL = { COMPLET: "Complet", PROVISOIRE: "Provisoire", INSUFFISANT: "Insuffisant" } as const;
const CONSTRAINT_LABEL = {
  CAPACITE: "la capacité de remboursement", GARANTIES: "les garanties disponibles", BESOIN: "le besoin déclaré", AUCUNE: "aucune contrainte calculable",
} as const;

export function buildDossierPdfContent(d: CreditDossier): Content[] {
  const cur = d.currency;
  const money = (v: number | null | undefined): string => {
    if (v === null || v === undefined || !Number.isFinite(v)) return "Non calculable";
    const digits = cur === "USD" ? 2 : 0;
    const body = Math.abs(v).toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
    return `${v < 0 ? "-" : ""}${body} ${cur}`.replace(/[\u202f\u00a0]/g, " ");
  };
  const pct = (v: number | null | undefined, digits = 1): string => (v === null || v === undefined ? "-" : `${(v * 100).toFixed(digits).replace(".", ",")} %`);
  const section = (title: string): Content => ({ text: title, style: "sectionTitle" });
  const th = (text: string, alignment: "left" | "right" = "left"): TableCell => ({ text, bold: true, fillColor: "#F2F6FC", alignment });
  const right = (text: string, bold = false): TableCell => ({ text, alignment: "right", bold });
  const table = (widths: Array<string | number>, body: TableCell[][]): Content => ({
    table: { headerRows: 1, widths, body }, layout: "lightHorizontalLines", margin: [0, 0, 0, 4],
  });

  const s = d.summary;
  const t = d.results.table;
  const hh = d.household;
  const rev = t.revenue;
  const share = (v: number | null) => (v === null || !(rev > 0) ? "-" : pct(v / rev));

  const out: Content[] = [];

  /* 1. Résumé */
  out.push(section("1. Résumé"));
  const amountLine = s.status === "COMPLET" && s.recommendedAmount !== null && s.recommendedAmount > 0
    ? `Montant pouvant être demandé : jusqu'à ${money(s.recommendedAmount)} sur ${s.durationMonths} mois, échéance ${money(s.installment)}. Contrainte : ${CONSTRAINT_LABEL[s.limitingConstraint]}.`
    : s.status === "INSUFFISANT"
      ? "Montant non calculé : historique de ventes insuffisant. Aucune valeur n'est inventée."
      : s.status === "PROVISOIRE"
        ? "Montant non affiché : des informations essentielles manquent (voir qualité des données)."
        : d.recommendation.reason;
  out.push({
    table: {
      widths: ["*", "*"],
      body: [
        [{ text: "Statut du dossier", bold: true }, STATUS_LABEL[s.status]],
        [{ text: "Monnaie d'analyse", bold: true }, `${cur} (1 USD = ${d.usdCdfRate.toLocaleString("fr-FR").replace(/[\u202f\u00a0]/g, " ")} CDF)`],
        [{ text: "CA mensuel retenu", bold: true }, money(s.retainedRevenue)],
        [{ text: "Capacité de remboursement mensuelle", bold: true }, money(s.capacity)],
        [{ text: "Garanties retenues", bold: true }, `${money(s.guaranteesTotal)} (couverture : ${pct(s.guaranteeCoverage, 0)})`],
      ],
    },
    layout: "lightHorizontalLines", margin: [0, 0, 0, 6],
  });
  out.push({ text: amountLine, margin: [0, 0, 0, 4] });

  /* 2. Tableau de résultats */
  out.push(section("2. Tableau de résultats (montants mensuels)"));
  const row = (label: string, v: number | null, bold = false): TableCell[] => [{ text: label, bold }, right(money(v), bold), right(share(v), bold)];
  out.push(table(["*", 110, 60], [
    [th("Rubrique"), th("Montant", "right"), th("% du CA", "right")],
    row("Chiffre d'affaires retenu", rev, true),
    row("- Coût d'achat des marchandises vendues", t.cmv),
    row("= Marge brute", t.grossMargin, true),
    row("- Charges de l'activité", t.charges),
    row("= Revenu net d'exploitation", t.netOperatingIncome, true),
    row(`- Dépenses du ménage (+ ${pct(d.params.householdUnforeseenRate, 0)} d'imprévus)`, hh.declared ? hh.total : null),
    row("+ Autres revenus du foyer", hh.otherIncome),
    row("= Revenu disponible", hh.capacity.disposableIncome, true),
    row(`x ${pct(d.params.capacityRate, 0)} = Capacité de remboursement`, hh.capacity.capacity, true),
  ]));
  out.push({ text: `CA : ${d.results.revenue.method}. ${d.results.cmv.note}`, style: "note" });

  /* 3. Charges */
  out.push(section("3. Charges de l'activité"));
  out.push(d.charges.byCategory.length === 0
    ? { text: "Aucune charge approuvée sur la période.", style: "note" }
    : table(["*", 110, 60], [
      [th("Catégorie"), th("Moyenne mensuelle", "right"), th("Part", "right")],
      ...d.charges.byCategory.map((c): TableCell[] => [CATEGORY_LABEL[c.category] ?? c.category, right(money(c.monthlyAverage)), right(pct(c.share))]),
      [{ text: "Total", bold: true }, right(money(d.charges.monthlyTotal), true), right("", true)],
    ]));

  /* 4. Ménage */
  out.push(section("4. Ménage"));
  out.push(!hh.declared
    ? { text: "Dépenses du ménage non renseignées : la capacité de remboursement est provisoire.", style: "note" }
    : table(["*", 110], [
      [th("Poste"), th("Montant mensuel", "right")],
      ...hh.lines.map((l): TableCell[] => [l.label, right(money(l.amount))]),
      ["Imprévus", right(money(hh.unforeseen))],
      [{ text: "Total du ménage", bold: true }, right(money(hh.total), true)],
      ["Autres revenus du foyer (hors activité)", right(money(hh.otherIncome))],
    ]));

  /* 5. Bilan */
  out.push(section("5. Bilan"));
  const b = d.balance;
  out.push({
    columns: [
      table(["*", 90], [
        [th("Actif"), th("Montant", "right")],
        ["Liquidités", right(money(b.cash))],
        ["Créances", right(money(b.receivables))],
        [b.stockValuationMixed ? "Stock (valorisation mixte)" : b.stockValuedAtSalePrice ? "Stock (au prix de vente)" : "Stock (au coût d'achat)", right(money(b.stock))],
        ["Immobilisations nettes", right(money(b.fixedAssets))],
        [{ text: "Total actif", bold: true }, right(money(b.totalAssets), true)],
      ]),
      table(["*", 90], [
        [th("Passif"), th("Montant", "right")],
        ["Dettes à court terme", right(money(b.shortTermDebts))],
        ["Dettes à long terme", right(money(b.longTermDebts))],
        ["Fonds propres", right(money(b.equity))],
        [{ text: "Total passif", bold: true }, right(money(b.totalDebts + b.equity), true)],
      ]),
    ],
    columnGap: 14,
  });

  /* 6. Ratios */
  out.push(section("6. Ratios"));
  out.push(table(["*", 70, 90, 60], [
    [th("Ratio"), th("Valeur", "right"), th("Seuil", "right"), th("Verdict", "right")],
    ...d.ratios.map((r): TableCell[] => [
      r.label,
      right(r.value === null ? "-" : r.unit === "jours" ? `${Math.round(r.value)} j` : pct(r.value)),
      right(`${r.comparator === "<=" ? "<=" : ">="} ${r.unit === "jours" ? `${r.threshold} j` : pct(r.threshold, 0)}`),
      right(r.verdict),
    ]),
  ]));

  /* 7. Garanties */
  out.push(section("7. Garanties"));
  out.push(d.guarantees.items.length === 0
    ? { text: "Aucune garantie mobilisable.", style: "note" }
    : table(["*", 80, 50, 80], [
      [th("Garantie"), th("Valeur", "right"), th("Décote", "right"), th("Valeur retenue", "right")],
      ...d.guarantees.items.map((g): TableCell[] => [g.label, right(money(g.baseValue)), right(pct(1 - g.factor, 0)), right(money(g.value))],),
      [{ text: "Total retenu", bold: true }, right(""), right(""), right(money(d.guarantees.total), true)],
    ]));
  out.push({ text: `Couverture exigée : ${pct(d.params.collateralCoverage, 0)} du montant du crédit. Garanties nécessaires pour le montant recommandé : ${d.guarantees.required === null ? "non calculables" : money(d.guarantees.required)}.`, style: "note" });

  /* 8. Proposition et échéancier */
  out.push(section("8. Proposition et échéancier"));
  const sim = d.simulation;
  if (!sim || s.status !== "COMPLET") {
    out.push({ text: "Aucune proposition chiffrée : le dossier n'est pas complet.", style: "note" });
  } else {
    out.push(table(["*", "*"], [
      [{ text: "Montant", bold: true }, money(sim.amount)],
      [{ text: "Durée", bold: true }, `${sim.durationMonths} mois`],
      [{ text: "Taux", bold: true }, `${pct(sim.monthlyRate)} par mois (${sim.mode === "D" ? "dégressif" : "intérêt constant"})`],
      [{ text: "Échéance mensuelle", bold: true }, `${money(sim.installment)} (${pct(s.installmentToCapacity, 0)} de la capacité)`],
      [{ text: "Total remboursé / intérêts", bold: true }, `${money(sim.totalRepaid)} / ${money(sim.totalInterest)}`],
      [{ text: "Taux effectif", bold: true }, sim.tieMonthly === null ? "-" : `${pct(sim.tieMonthly, 2)} par mois (${pct(sim.tieAnnualEffective, 0)} par an)`],
    ]));
    out.push(table([30, "*", "*", "*", "*"], [
      [th("N°"), th("Échéance", "right"), th("Intérêt", "right"), th("Capital", "right"), th("Solde", "right")],
      ...sim.schedule.map((r): TableCell[] => [String(r.n), right(money(r.payment)), right(money(r.interest)), right(money(r.principal)), right(money(r.balance))]),
    ]));
  }

  /* Signaux et qualité */
  out.push(section("Signaux et qualité des données"));
  out.push({
    ul: [
      ...d.signals.map((x) => x.message),
      ...d.dataQuality.missing.map((m) => `Donnée manquante : ${m.field}. ${m.impact}`),
    ],
    fontSize: 9,
  });

  out.push({ text: "Estimation indicative fondée sur les données du commerçant. La décision de crédit appartient à l'institution financière.", style: "footer", margin: [0, 10, 0, 0] });
  return out;
}
