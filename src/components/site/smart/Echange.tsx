"use client";

import * as m from "motion/react-m";
import type { ReactNode } from "react";
import { usePret } from "./Mouvement";

/** Contenu qui change après un geste : quand `cle` change, le nouveau contenu glisse en place (220 ms). */
export default function Echange({ cle, children, className }: { cle: string | number; children: ReactNode; className?: string }) {
  const pret = usePret();
  return (
    <m.div key={cle} className={className} initial={pret ? { opacity: 0, y: 8 } : false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
      {children}
    </m.div>
  );
}
