"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Rend un téléphone utilisable au clavier. Tant que la touche Tab est dedans, `tenu` vaut true :
 * l'écran cesse de suivre le défilement, sinon le bouton choisi disparaîtrait sous le focus.
 * Quand un bouton validé quitte l'écran, le focus passe au bouton suivant, ou reste sur le téléphone.
 */
export default function TelephoneClavier({ children }: { children: (tenu: boolean) => ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  const [tenu, setTenu] = useState(false);

  useEffect(() => {
    const e = el.current;
    if (!e) return;
    let attente = 0;
    const entrer = (ev: FocusEvent) => {
      const t = ev.target as HTMLElement;
      setTenu(e.contains(t) && t.matches(":focus-visible"));
    };
    const lacher = () => setTenu(false);
    const presser = (ev: MouseEvent) => {
      // detail 0 : bouton activé au clavier ou par un lecteur d'écran.
      if (ev.detail !== 0) return;
      const presse = ev.target as HTMLElement;
      const debut = performance.now();
      window.clearInterval(attente);
      attente = window.setInterval(() => {
        const actif = document.activeElement;
        const ailleurs = actif && actif !== document.body && !e.contains(actif);
        if (ailleurs || performance.now() - debut > 4000) return window.clearInterval(attente);
        if (getComputedStyle(presse).visibility !== "hidden") return;
        window.clearInterval(attente);
        const suivant = [...e.querySelectorAll<HTMLElement>("button")].find((b) => getComputedStyle(b).visibility !== "hidden");
        (suivant ?? e).focus({ preventScroll: true });
      }, 120);
    };
    document.addEventListener("focusin", entrer);
    document.addEventListener("pointerdown", lacher);
    window.addEventListener("wheel", lacher, { passive: true });
    e.addEventListener("click", presser);
    return () => {
      window.clearInterval(attente);
      document.removeEventListener("focusin", entrer);
      document.removeEventListener("pointerdown", lacher);
      window.removeEventListener("wheel", lacher);
      e.removeEventListener("click", presser);
    };
  }, []);

  return (
    <div ref={el} tabIndex={-1} className="ac-telephone-clavier">
      {children(tenu)}
    </div>
  );
}
