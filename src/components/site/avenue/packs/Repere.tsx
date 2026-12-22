"use client";

import { useEffect, useState } from "react";
import { AIDE_AU_CHOIX } from "@/content/site/packs";
import { PLANS, type Plan } from "@/lib/payments/plans";
import { useAvenue } from "../kit/contexte";

const FENETRES = 9;
const ARRETS: { u: number; id: string; nom: string; plan: Plan | null }[] = [
  { u: 0, id: "starter", nom: PLANS.STARTER.name, plan: "STARTER" },
  { u: 1.2, id: "business", nom: PLANS.BUSINESS.name, plan: "BUSINESS" },
  { u: 2.1, id: "premium", nom: PLANS.PREMIUM.name, plan: "PREMIUM" },
  { u: 2.9, id: "aide", nom: AIDE_AU_CHOIX.titre, plan: null },
];

const LUMIERES: Record<Plan, number> = { STARTER: 1, BUSINESS: 5, PREMIUM: FENETRES };

/** Repère de la visite : la rue en petit, avec autant de fenêtres allumées que dans la scène. */
export default function Repere({ conseil }: { conseil: Plan | null }) {
  const { suivre, trois } = useAvenue();
  const [ici, setIci] = useState(0);
  useEffect(() => suivre((u) => setIci(Math.max(0, ARRETS.findLastIndex((a) => u >= a.u - 0.1)))), [suivre]);
  if (!trois) return null;
  const plan = ARRETS[ici].plan ?? conseil;
  const lumieres = plan ? LUMIERES[plan] : 0;
  return (
    <nav className="pk-repere" aria-label="Les packs">
      <ol>
        {ARRETS.map((a, i) => (
          <li key={a.id}>
            <a href={`#${a.id}`} aria-current={i === ici ? "step" : undefined}>{a.nom}</a>
          </li>
        ))}
      </ol>
      <p aria-hidden="true" className="pk-rue">
        {Array.from({ length: FENETRES }, (_, i) => (
          // La lumière part du milieu de la rue.
          <span key={i} className={Math.abs(i - (FENETRES - 1) / 2) < lumieres / 2 ? "allumee" : ""} />
        ))}
      </p>
      <a className="pk-tarif" href="#comparer">Voir le registre</a>
    </nav>
  );
}
