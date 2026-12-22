"use client";

import { useEffect, useId, useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";
import styles from "./LogoAnime.module.css";

/* Tracés officiels de public/images/logo/logo-horizontal-*.svg : ne pas les modifier. */
const AUVENT = "M130 90 C175 0 236 0 320 0 H635 C655 0 666 38 675 74 Q681 90 669 90 Z";
const E_HAUT = "M0 326 C0 176 120 105 258 105 C350 105 441 173 441 280 C441 332 408 354 350 354 H136 V252 H348 C358 224 321 201 290 201 H181 C95 201 41 258 0 326 Z";
const E_BAS = "M113 270 V350 C113 400 157 421 209 421 H352 V520 H155 C70 520 15 465 15 394 C15 342 57 295 113 270 Z";
const T_PIED = "M468 117 H675 V165 C675 201 651 208 610 208 H565 V362 C565 455 492 520 352 520 V421 H377 C438 421 468 388 468 332 Z";
const SYMBOLE = "translate(70 70) scale(0.4888888888888889)";
const NOM: [number, string][] = [
  [0, "M188 1493H1227V1202H573V924H1188V633H573V291H1249V0H188Z"],
  [1399, "M188 1493H573V291H1249V0H188Z"],
  [2704, "M188 1493H678L1018 694L1360 1493H1849V0H1485V1092L1141 287H897L553 1092V0H188Z"],
  [4742, "M188 1493H1227V1202H573V924H1188V633H573V291H1249V0H188Z"],
  [6141, "M1227 1446V1130Q1104 1185 987.0 1213.0Q870 1241 766 1241Q628 1241 562.0 1203.0Q496 1165 496 1085Q496 1025 540.5 991.5Q585 958 702 934L866 901Q1115 851 1220.0 749.0Q1325 647 1325 459Q1325 212 1178.5 91.5Q1032 -29 731 -29Q589 -29 446.0 -2.0Q303 25 160 78V403Q303 327 436.5 288.5Q570 250 694 250Q820 250 887.0 292.0Q954 334 954 412Q954 482 908.5 520.0Q863 558 727 588L578 621Q354 669 250.5 774.0Q147 879 147 1057Q147 1280 291.0 1400.0Q435 1520 705 1520Q828 1520 958.0 1501.5Q1088 1483 1227 1446Z"],
  [7616, "M111 735H739V444H111Z"],
  [8466, "M10 1493H1386V1202H891V0H506V1202H10Z"],
  [9863, "M188 1493H1227V1202H573V924H1188V633H573V291H1249V0H188Z"],
  [11262, "M188 1493H573V948L1128 1493H1575L856 786L1649 0H1167L573 588V0H188Z"],
  [12849, "M1094 272H492L397 0H10L563 1493H1022L1575 0H1188ZM588 549H997L793 1143Z"],
];

/* Le lambrequin n'apparaît que pendant le mouvement ; le chemin du pinceau sert de masque aux formes. */
const LAMBREQUIN = "M130 80V90a38.5 36 0 0 0 77 0a38.5 36 0 0 0 77 0a38.5 36 0 0 0 77 0a38.5 36 0 0 0 77 0a38.5 36 0 0 0 77 0a38.5 36 0 0 0 77 0a38.5 36 0 0 0 77 0V80Z";
const PINCEAU = {
  e: "M-8 340C14 232 95 153 258 153C352 153 395 215 395 272C395 296 376 303 350 303H100",
  b: "M112 250C70 296 64 345 64 394C64 440 104 470 160 470H380",
  t: "M700 162H516V350C516 425 450 470 330 470",
  nom: "M430 192H1420",
};

type Variante = "menu" | "grand" | "attente" | "fixe";
const DUREE = { menu: 1200, grand: 1800 };
const VISITE = "elmes-logo-vu";

/** Vrai une seule fois par visite. Stockage bloqué : une fois par chargement de page. */
function premiereFois() {
  const w = window as Window & { __logoVu?: boolean };
  if (w.__logoVu) return false;
  w.__logoVu = true;
  try {
    if (sessionStorage.getItem(VISITE)) return false;
    sessionStorage.setItem(VISITE, "1");
  } catch {}
  return true;
}

/* Même décision, prise pendant la lecture du HTML : l'animation part avant le premier affichage, sans clignoter. */
const DEPART = {
  menu: `(function(e,v){if(window.__logoVu)return;window.__logoVu=true;try{if(sessionStorage.getItem(v))return;sessionStorage.setItem(v,"1")}catch(_){}e.dataset.joue="1"})(document.currentScript.previousElementSibling,"${VISITE}")`,
  grand: `(function(e){var r=e.getBoundingClientRect();if(r.height&&r.top<innerHeight&&r.bottom>0)e.dataset.joue="1"})(document.currentScript.previousElementSibling)`,
};

/** Joue le logo depuis le début, puis rend le dessin officiel sans aucun masque. */
export function jouerLogo(svg: SVGSVGElement, variante: "menu" | "grand") {
  delete svg.dataset.joue;
  svg.getBoundingClientRect(); // relance les animations CSS
  svg.dataset.joue = "1";
  finir(svg, variante);
}

const fins = new WeakMap<SVGSVGElement, number>();
function finir(svg: SVGSVGElement, variante: "menu" | "grand") {
  window.clearTimeout(fins.get(svg));
  fins.set(svg, window.setTimeout(() => delete svg.dataset.joue, DUREE[variante] + 100));
}

const sansAbonnement = () => () => {};

type Props = {
  /** menu : une fois par visite. grand : en entrant à l'écran. attente : boucle calme. fixe : jamais animé. */
  variante?: Variante;
  /** couleur sur fond clair, blanc sur fond sombre. */
  ton?: "couleur" | "blanc";
  /** Variante `grand` dans une scène 3D : passer à vrai quand la surface devient visible. Sinon, l'écran décide. */
  visible?: boolean;
  className?: string;
};

/** Le logo officiel. L'auvent se déroule, les trois autres formes et le nom se peignent, la lumière s'allume. */
export default function LogoAnime({ variante = "fixe", ton = "couleur", visible, className = "h-8" }: Props) {
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const duServeur = useSyncExternalStore(sansAbonnement, () => false, () => true);
  const hydrate = useRef(duServeur);
  const joue = useRef(false);

  useLayoutEffect(() => {
    const el = svg.current;
    if (!el || (variante !== "menu" && variante !== "grand")) return;
    if (el.dataset.joue === "1") {
      joue.current = true;
      finir(el, variante); // lancé par le script du HTML
    } else if (variante === "menu" && premiereFois()) jouerLogo(el, "menu");
  }, [variante]);

  useEffect(() => {
    const el = svg.current;
    if (!el || variante !== "grand" || joue.current) return;
    const lancer = () => {
      joue.current = true;
      jouerLogo(el, "grand");
    };
    if (visible !== undefined) {
      if (visible) lancer();
      else el.dataset.joue = "pret";
      return;
    }
    const r = el.getBoundingClientRect();
    const dehors = r.top >= window.innerHeight || r.bottom <= 0;
    // Déjà lu par le visiteur : on ne l'efface pas pour le rejouer.
    if (!dehors && hydrate.current) return;
    el.dataset.joue = "pret";
    const oeil = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        oeil.disconnect();
        lancer();
      },
      { threshold: 0.6 },
    );
    oeil.observe(el);
    return () => oeil.disconnect();
  }, [variante, visible]);

  const anime = variante !== "fixe";
  const peint = anime && variante !== "attente";
  const url = (nom: string) => `url(#${id}${nom})`;
  const masque = (nom: string) => (peint ? ({ "--masque": url(nom) } as CSSProperties) : undefined);
  const depart = variante === "menu" || (variante === "grand" && visible === undefined) ? DEPART[variante] : null;

  return (
    <>
      <svg
        ref={svg}
        role="img"
        aria-label="ELMES-TEKA"
        viewBox="70 70 1317 254.3"
        width={166}
        height={32}
        className={`${styles.logo} ${styles[ton]} ${styles[variante]} w-auto ${className}`}
        suppressHydrationWarning
      >
        {anime && (
          <defs>
            {peint &&
              (["e", "b", "t", "nom"] as const).map((cle) => (
                <mask key={cle} id={id + cle} maskUnits="userSpaceOnUse" {...(cle === "nom" ? { x: 420, y: 120, width: 1000, height: 145 } : { x: -20, y: 80, width: 720, height: 460 })}>
                  <path d={PINCEAU[cle]} pathLength={1} className={`${styles.trait} ${styles[cle]}`} />
                  <path d={PINCEAU[cle]} pathLength={1} className={`${styles.trait} ${styles.pointe} ${styles[cle]}`} />
                </mask>
              ))}
            <clipPath id={id + "formes"}>
              <path d={E_HAUT} />
              <path d={E_BAS} />
              <path d={T_PIED} />
            </clipPath>
            <linearGradient id={id + "clarte"} x1="0" y1="0" x2="0" y2="1">
              <stop className={styles.chaud} />
              <stop offset="1" className={styles.chaud} stopOpacity="0" />
            </linearGradient>
          </defs>
        )}
        <g transform={SYMBOLE}>
          <path className={styles.fonce} style={masque("e")} d={E_HAUT} />
          <path className={styles.fonce} style={masque("b")} d={E_BAS} />
          <path className={styles.clair} style={masque("t")} d={T_PIED} />
          {anime && (
            <g className={styles.lumiere} clipPath={url("formes")}>
              <rect y="104" width="675" height="300" fill={url("clarte")} />
            </g>
          )}
          {anime && <path className={styles.neon} d="M152 103H655" pathLength={1} />}
          <g className={styles.auvent}>
            {anime && <path className={`${styles.clair} ${styles.lambrequin}`} d={LAMBREQUIN} />}
            <path className={styles.clair} d={AUVENT} />
          </g>
        </g>
        <g className={styles.nom} style={masque("nom")}>
          <g transform="translate(450 241) scale(0.06494140625 -0.06494140625)">
            {NOM.map(([x, d]) => (
              <path key={x} transform={`translate(${x} 0)`} d={d} />
            ))}
          </g>
        </g>
      </svg>
      {duServeur && depart && <script dangerouslySetInnerHTML={{ __html: depart }} />}
    </>
  );
}
