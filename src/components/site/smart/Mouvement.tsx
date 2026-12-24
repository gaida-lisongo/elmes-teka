"use client";

import { LazyMotion, MotionConfig } from "motion/react";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

const Pret = createContext(false);

/** Vrai quand les animations sont chargées. Avant, rien ne doit être masqué. */
export const usePret = () => useContext(Pret);

/** Posé une seule fois, dans le layout du site public. */
export default function Mouvement({ children }: { children: ReactNode }) {
  const [pret, setPret] = useState(false);
  const charger = useCallback(
    () =>
      import("./animations").then((module) => {
        setTimeout(() => setPret(true), 0);
        return module.default;
      }),
    [],
  );
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={charger} strict>
        <Pret value={pret}>{children}</Pret>
      </LazyMotion>
    </MotionConfig>
  );
}
