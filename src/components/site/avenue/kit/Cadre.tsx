"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Contexte, type ContexteAvenue, type Surface, type Troncon } from "./contexte";
import type { Parcours3D } from "./lieux";
import type { Monde } from "./monde";
import "./kit.css";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

type Niveau = "images" | "leger" | "complet";

/** Les trois niveaux d'appareil du skill elmes-site. */
function mesurerNiveau(): Niveau {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "images";
  if (n.connection?.saveData || (n.deviceMemory !== undefined && n.deviceMemory <= 2)) return "images";
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return "images";
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return window.matchMedia("(pointer: coarse), (max-width: 767px)").matches ? "leger" : "complet";
}

const borner = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const hautMenu = () => parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 72;

/**
 * Une page dans l'avenue. Le serveur rend des images fixes et tous les textes ; la 3D vient ensuite se glisser
 * derrière, et les surfaces HTML (`Surface`) se collent aux objets du décor.
 */
export default function Cadre({ parcours, children }: { parcours: Parcours3D; children: ReactNode }) {
  const racine = useRef<HTMLDivElement>(null);
  const voile = useRef<HTMLDivElement>(null);
  const monde = useRef<Monde | null>(null);
  const surfaces = useRef(new Set<Surface>());
  const troncons = useRef(new Set<Troncon>());
  const suiveurs = useRef(new Set<(u: number) => void>());
  const u = useRef(0);
  const [niveau, setNiveau] = useState<Niveau>("images");
  const [pret, setPret] = useState(false);
  const trois = niveau !== "images" && pret;

  // La 3D n'arrive qu'après le texte et l'image.
  useEffect(() => {
    const lancer = () => setNiveau(mesurerNiveau());
    const attente = window.setTimeout(lancer, 350);
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)");
    const changer = () => {
      setPret(false);
      lancer();
    };
    reduit.addEventListener("change", changer);
    return () => {
      window.clearTimeout(attente);
      reduit.removeEventListener("change", changer);
    };
  }, []);

  // Une seule source : le défilement du navigateur, lu sans jamais le détourner.
  useEffect(() => {
    let demande = 0;
    const lire = () => {
      demande = 0;
      const menu = hautMenu(), h = window.innerHeight;
      const tous = [...troncons.current].sort((x, y) => x.de - y.de);
      let v = tous[0]?.de ?? 0;
      for (const t of tous) {
        const b = t.el.getBoundingClientRect();
        if (b.top - menu > 0) {
          // Le tronçon suivant pointe en bas de l'écran : le décor l'attend déjà.
          if (b.top < h) v = t.de;
          break;
        }
        v = t.de + borner((menu - b.top) / Math.max(1, b.height - (h - menu))) * (t.a - t.de);
      }
      u.current = v;
      monde.current?.avancer(v);
      suiveurs.current.forEach((f) => f(v));
    };
    const prevoir = () => {
      demande ||= requestAnimationFrame(lire);
    };
    lire();
    window.addEventListener("scroll", prevoir, { passive: true });
    window.addEventListener("resize", prevoir);
    return () => {
      cancelAnimationFrame(demande);
      window.removeEventListener("scroll", prevoir);
      window.removeEventListener("resize", prevoir);
    };
  }, [trois]);

  const aller = useCallback((v: number) => {
    for (const t of troncons.current) {
      if (v < t.de || v > t.a) continue;
      const menu = hautMenu();
      const b = t.el.getBoundingClientRect();
      const course = b.height - (window.innerHeight - menu);
      window.scrollTo({ top: window.scrollY + b.top - menu + (course * (v - t.de)) / (t.a - t.de), behavior: "instant" });
      return;
    }
  }, []);

  // Le passage à la 3D change la hauteur de la page : on garde la place du visiteur.
  const place = useRef<number | null>(null);
  const surPret = useCallback(() => {
    const etapes = [...(racine.current?.querySelectorAll<HTMLElement>("[data-etape]") ?? [])];
    const milieu = window.innerHeight / 2;
    const ici = etapes.find((e) => {
      const b = e.getBoundingClientRect();
      return b.top <= milieu && b.bottom > milieu;
    });
    place.current = window.scrollY > 40 && ici ? Number(ici.dataset.etape) : null;
    monde.current?.avancer(u.current);
    setPret(true);
  }, []);
  useEffect(() => {
    if (trois && place.current !== null) aller(place.current);
  }, [trois, aller]);

  /** À chaque image : les surfaces HTML suivent la caméra. */
  const surImage = useCallback((m: Monde) => {
    if (voile.current) voile.current.style.opacity = m.voile.toFixed(3);
    const v = m.avance;
    for (const s of surfaces.current) {
      const [de, a] = m.enHauteur ? [s.deHaut, s.aHaut] : [s.de, s.a];
      const o = borner(Math.min((v - de) / 0.09, (a - v) / 0.09) + 1e-3);
      const st = s.el.style;
      if (o <= 0.002) {
        if (st.opacity !== "0") {
          st.opacity = "0";
          st.pointerEvents = "none";
        }
        continue;
      }
      const pl = m.enHauteur ? s.haut : s.large;
      if (st.width !== `${pl.px}px`) st.width = `${pl.px}px`;
      const r = m.projeter(pl, s.el.offsetHeight);
      if (!r) {
        st.opacity = "0";
        continue;
      }
      st.transform = r.matrice;
      st.opacity = o.toFixed(3);
      st.pointerEvents = o > 0.6 ? "auto" : "none";
      const coupe = r.coupe > 0.5 ? `inset(${r.coupe.toFixed(1)}px -50px -50px -50px)` : "";
      if (st.clipPath !== coupe) st.clipPath = coupe;
    }
  }, []);

  const contexte = useMemo<ContexteAvenue>(
    () => ({
      trois,
      avec: (f) => {
        if (monde.current) f(monde.current);
      },
      inscrire: (s) => {
        surfaces.current.add(s);
        return () => surfaces.current.delete(s);
      },
      tracer: (t) => {
        troncons.current.add(t);
        return () => troncons.current.delete(t);
      },
      suivre: (f) => {
        suiveurs.current.add(f);
        f(u.current);
        return () => suiveurs.current.delete(f);
      },
      aller,
    }),
    [trois, aller],
  );

  const surMonde = useCallback((m: Monde | null) => {
    monde.current = m;
  }, []);
  const surEchec = useCallback(() => setNiveau("images"), []);

  return (
    <Contexte.Provider value={contexte}>
      <div ref={racine} className={`av-monde${trois ? " av-3d" : ""}`}>
        {niveau !== "images" && (
          <div className="av-decor" aria-hidden="true">
            <div className="av-decor-colle">
              <Scene leger={niveau === "leger"} parcours={parcours} onMonde={surMonde} onPret={surPret} onImage={surImage} onEchec={surEchec} />
              <div ref={voile} className="av-voile" />
            </div>
          </div>
        )}
        {children}
      </div>
    </Contexte.Provider>
  );
}
