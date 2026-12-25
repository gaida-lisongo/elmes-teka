"use client";

import * as m from "motion/react-m";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePret } from "./Mouvement";

const VUES = {
  cache: { opacity: 0, y: 22, transition: { duration: 0 } },
  visible: { opacity: 1, y: 0 },
};

/**
 * Fait apparaître un bloc une seule fois, quand il entre à l'écran.
 * Le serveur le rend visible ; il n'est masqué que s'il est encore sous l'écran et que les animations sont chargées.
 * Sans JavaScript, en mouvement réduit ou si le chargement échoue, il reste simplement là.
 */
export default function Apparait({ children, retard = 0, className, id }: { children: ReactNode; retard?: number; className?: string; id?: string }) {
  const bloc = useRef<HTMLDivElement>(null);
  const pret = usePret();
  const [cache, setCache] = useState(false);

  useEffect(() => {
    const el = bloc.current;
    if (!el || !pret || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let premier = true;
    const oeil = new IntersectionObserver(
      ([e]) => {
        if (premier && !e.isIntersecting && e.boundingClientRect.top >= window.innerHeight) setCache(true);
        else if (premier || e.isIntersecting) {
          setCache(false);
          oeil.disconnect();
        }
        premier = false;
      },
      // Marge immense vers le haut : un bloc sauté par une ancre compte comme vu et ne reste pas masqué.
      { rootMargin: "100000px 0px -8% 0px" },
    );
    oeil.observe(el);
    return () => oeil.disconnect();
  }, [pret]);

  return (
    <m.div
      ref={bloc}
      id={id}
      className={className}
      initial={false}
      animate={cache ? "cache" : "visible"}
      variants={VUES}
      transition={{ duration: 0.5, delay: retard, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </m.div>
  );
}
