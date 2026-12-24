"use client";

import { Children, useRef, useState, type ReactNode } from "react";
import { AngleLeftIcon, AngleRightIcon } from "@/icons";

/**
 * Suite de vues qui défile avec le doigt, les flèches ou le clavier, avec un compteur.
 * Le défilement est celui du navigateur : sans JavaScript, il marche encore.
 */
export default function Defilement({ libelle, children }: { libelle: string; children: ReactNode }) {
  const piste = useRef<HTMLUListElement>(null);
  const [vue, setVue] = useState(0);
  const total = Children.count(children);

  const positions = () => {
    const vues = [...(piste.current?.children ?? [])] as HTMLElement[];
    return vues.map((v) => v.offsetLeft - vues[0].offsetLeft);
  };
  const suivre = () => {
    const el = piste.current;
    if (!el) return;
    const x = el.scrollLeft;
    if (x + el.clientWidth >= el.scrollWidth - 4) return setVue(total - 1);
    const ecarts = positions().map((p) => Math.abs(p - x));
    setVue(ecarts.indexOf(Math.min(...ecarts)));
  };
  const aller = (n: number) => piste.current?.scrollTo({ left: positions()[n], behavior: "smooth" });

  return (
    <div className="st-defile" role="group" aria-roledescription="carrousel" aria-label={libelle}>
      <ul ref={piste} className="st-defile-piste" tabIndex={0} aria-label={`${libelle}, liste à faire défiler`} onScroll={suivre}>
        {Children.map(children, (enfant) => (
          <li>{enfant}</li>
        ))}
      </ul>
      <div className="st-defile-barre">
        <p aria-live="polite">
          <span className="sr-only">Vue </span>
          <strong>{vue + 1}</strong> / {total}
        </p>
        <button type="button" className="st-rond" aria-label="Vue précédente" disabled={vue === 0} onClick={() => aller(vue - 1)}>
          <AngleLeftIcon aria-hidden="true" />
        </button>
        <button type="button" className="st-rond" aria-label="Vue suivante" disabled={vue === total - 1} onClick={() => aller(vue + 1)}>
          <AngleRightIcon aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
