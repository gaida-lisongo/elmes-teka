"use client";

import { useState } from "react";
import Bouton from "@/components/site/Bouton";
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
/** Le registre est ouvert : cinq thèmes sur la page de gauche, le reste à droite. */
const PAGES = [COMPARISON_GROUPS.slice(0, 5), COMPARISON_GROUPS.slice(5)];

function Theme({ groupe }: { groupe: ComparisonGroup }) {
  const [ouvert, setOuvert] = useState(true);
  return (
    <tbody>
      <tr className="rg-theme">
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
        <tr key={f.label} hidden={!ouvert}>
          <th scope="row">
            {f.label}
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
                <span className="rg-valeur">{f.values[plan]}</span>
              ) : isIncluded(f, plan) ? (
                <span role="img" aria-label="Inclus" className="rg-oui">
                  <CheckLineIcon aria-hidden="true" />
                </span>
              ) : (
                <span role="img" aria-label="Non inclus" className="rg-non" />
              )}
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}

/** Le comparatif complet, tenu comme un registre de commerce ouvert sur le comptoir. */
export default function Registre() {
  return (
    <div className="rg-registre">
      {PAGES.map((groupes, page) => (
        <div key={page} className="rg-page">
          <table>
            <caption className="sr-only">
              Fonctionnalités incluses dans les packs, page {page + 1} sur {PAGES.length} : {groupes.map((g) => g.title).join(", ")}
            </caption>
            <colgroup>
              <col />
              {COMPARISON_PLANS.map((plan) => (
                <col key={plan} className="rg-colonne" />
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
            {groupes.map((g) => (
              <Theme key={g.id} groupe={g} />
            ))}
            {page === PAGES.length - 1 && (
              <tfoot>
                <tr>
                  <th scope="row">Total des fonctionnalités</th>
                  {COMPARISON_PLANS.map((plan) => (
                    <td key={plan}>{countIncluded(plan)}</td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
          {page === PAGES.length - 1 && (
            <>
              <div className="rg-choisir">
                {COMPARISON_PLANS.map((plan, i) => (
                  <Bouton key={plan} compact variante={i === 0 ? "principal" : "secondaire"} href={`/signup?plan=${plan}`}>Choisir {PLANS[plan].name}</Bouton>
                ))}
              </div>
              <ol className="rg-notes">
                {NOTES.map((n) => (
                  <li key={n}>{COMPARISON_NOTES[n]}</li>
                ))}
              </ol>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
