"use client";

import { useEffect, useRef } from "react";
import type { Parcours3D } from "./lieux";
import { Monde } from "./monde";

interface Props {
  leger: boolean;
  parcours: Parcours3D;
  /** Reçoit le moteur au montage, null au démontage. */
  onMonde: (m: Monde | null) => void;
  onPret: () => void;
  onImage: (m: Monde) => void;
  onEchec: () => void;
}

/** La toile WebGL. Chargée à part, jamais rendue par le serveur. */
export default function Scene({ leger, parcours, onMonde, onPret, onImage, onEchec }: Props) {
  const hote = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = hote.current;
    if (!el) return;
    let annule = false;
    let nettoyer = () => {};
    const police = getComputedStyle(el).getPropertyValue("--st-police-titre").trim() || "system-ui";

    const demarrer = async () => {
      await document.fonts.load(`900 60px ${police}`, "VOYEZ É").catch(() => undefined);
      if (annule) return;
      // Une toile neuve à chaque montage : un contexte WebGL libéré ne se réutilise pas.
      const toile = document.createElement("canvas");
      el.appendChild(toile);
      let monde: Monde;
      try {
        monde = new Monde(toile, { leger, ...parcours, police: `${police}, system-ui, sans-serif`, onPret, onImage });
      } catch (error) {
        console.warn("[AVENUE] 3D indisponible, images fixes conservées", error);
        toile.remove();
        onEchec();
        return;
      }
      onMonde(monde);
      if (process.env.NODE_ENV !== "production") Object.assign(window, { __avenue: monde });

      let visible = true;
      const marche = () => monde.marcher(visible && !document.hidden);
      const taille = new ResizeObserver(() => monde.redimensionner(el.clientWidth, el.clientHeight));
      taille.observe(el);
      monde.redimensionner(el.clientWidth, el.clientHeight);
      const vue = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        marche();
      });
      vue.observe(el);
      const souris = (e: PointerEvent) => {
        if (e.pointerType === "mouse") monde.pointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
      };
      window.addEventListener("pointermove", souris, { passive: true });
      document.addEventListener("visibilitychange", marche);
      marche();

      nettoyer = () => {
        window.removeEventListener("pointermove", souris);
        document.removeEventListener("visibilitychange", marche);
        taille.disconnect();
        vue.disconnect();
        onMonde(null);
        monde.detruire();
        toile.remove();
      };
    };
    demarrer();

    return () => {
      annule = true;
      nettoyer();
    };
  }, [leger, parcours, onMonde, onPret, onImage, onEchec]);

  return <div ref={hote} className="av-toile" />;
}
