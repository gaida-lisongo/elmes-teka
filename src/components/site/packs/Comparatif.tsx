"use client";

import { useState } from "react";
import Bouton from "@/components/site/Bouton";
import Bascule from "@/components/site/smart/Bascule";
import { CheckLineIcon, ChevronDownIcon } from "@/icons";
import {
  COMPARISON_GROUPS,
  COMPARISON_NOTES,
  COMPARISON_PLANS,
  countIncluded,
  isIncluded,
  type ComparisonGroup,
  type ComparisonNote,
} from "@/lib/marketing/pack-comparison";
import { PLANS } from "@/lib/payments/plans";

const NOTES = Object.keys(COMPARISON_NOTES) as ComparisonNote[];
const VUES = [
  { cle: "tout", nom: "Tout voir" },
  { cle: "ecarts", nom: "Ce qui change" },
] as const;
/** Seul mot trop long pour la colonne à 360 px : on indique où le couper. */
const cesure = (texte: string) => texte.replace("approvisionnement", "approvisionne\u00adment");
type Vue = (typeof VUES)[number]["cle"];

function Theme({ groupe, vue }: { groupe: ComparisonGroup; vue: Vue }) {
  const [ouvert, setOuvert] = useState(true);
  // Inclus dès le premier pack = identique dans les trois.
  const montre = (f: ComparisonGroup["features"][number]) => vue === "tout" || !isIncluded(f, COMPARISON_PLANS[0]);
  return (
    <tbody hidden={!groupe.features.some(montre)}>
      <tr className="cp-theme">
        <th scope="rowgroup">
          <button type="button" aria-expanded={ouvert} onClick={() => setOuvert((v) => !v)}>
            {groupe.title}
            <ChevronDownIcon aria-hidden="true" />
          </button>
        </th>
        {COMPARISON_PLANS.map((plan) => (
          <td key={plan}>
            {countIncluded(plan, groupe.features)}
            <span className="sr-only"> fonctionnalités en {PLANS[plan].name}</span>
          </td>
        ))}
      </tr>
      {groupe.features.map((f) => (
        <tr key={f.label} hidden={!ouvert || !montre(f)}>
          <th scope="row">
            {cesure(f.label)}
            {f.note && (
              <sup>
                <span className="sr-only">, voir la note </span>
                {NOTES.indexOf(f.note as ComparisonNote) + 1}
              </sup>
            )}
          </th>
          {COMPARISON_PLANS.map((plan) => (
            <td key={plan}>
              {f.values ? (
                <span className="cp-valeur">{f.values[plan]}</span>
              ) : isIncluded(f, plan) ? (
                <span role="img" aria-label="Inclus" className="cp-oui">
                  <CheckLineIcon aria-hidden="true" />
                </span>
              ) : (
                <span role="img" aria-label="Non inclus" className="cp-non" />
              )}
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}

/** Le comparatif complet : une ligne par fonctionnalité, les trois packs toujours côte à côte. */
export default function Comparatif() {
  const [vue, setVue] = useState<Vue>("tout");
  return (
    <>
      <Bascule libelle="Fonctionnalités affichées" choix={VUES} valeur={vue} onChange={setVue} />
      <table className="cp-table">
        <caption className="sr-only">Fonctionnalités incluses dans chaque pack</caption>
        <colgroup>
          <col />
          {COMPARISON_PLANS.map((plan) => (
            <col key={plan} className="cp-colonne" />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th scope="col"><span className="sr-only">Fonctionnalité</span></th>
            {COMPARISON_PLANS.map((plan) => (
              <th key={plan} scope="col">
                {PLANS[plan].name} <b>{PLANS[plan].annualUsd} $</b>
              </th>
            ))}
          </tr>
        </thead>
        {COMPARISON_GROUPS.map((g) => (
          <Theme key={g.id} groupe={g} vue={vue} />
        ))}
        <tfoot>
          <tr>
            <th scope="row">Total des fonctionnalités</th>
            {COMPARISON_PLANS.map((plan) => (
              <td key={plan}>{countIncluded(plan)}</td>
            ))}
          </tr>
        </tfoot>
      </table>
      <div className="cp-choisir">
        {COMPARISON_PLANS.map((plan) => (
          <Bouton key={plan} compact variante="nuit" href={`/signup?plan=${plan}`}>Choisir {PLANS[plan].name}</Bouton>
        ))}
      </div>
      <ol className="cp-notes">
        {NOTES.map((n) => (
          <li key={n}>{COMPARISON_NOTES[n]}</li>
        ))}
      </ol>
    </>
  );
}
