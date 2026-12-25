/*
 * Dessins de la page : formes simples, aucune personne ni aucun lieu réel représenté.
 * Décoratifs : le texte des chapitres dit tout, les lecteurs d'écran les ignorent.
 */
import type { ReactNode } from "react";

const NUIT = "#081a33";
const BLEU = "#124a99";
const ACCENT = "#3988ff";
const PALE = "#d5e1f1";
const BLANC = "#ffffff";
const LUMIERE = "#f59e0b";

const Cadre = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 400 320" aria-hidden="true" focusable="false">{children}</svg>
);

/** Un rideau de boutique baissé. */
function Rideau() {
  return (
    <Cadre>
      <rect x="50" y="30" width="300" height="34" rx="8" fill={BLEU} />
      <rect x="66" y="64" width="268" height="216" fill="#1d3a63" />
      {Array.from({ length: 11 }, (_, i) => <rect key={i} x="66" y={64 + i * 19} width="268" height="4" fill={NUIT} />)}
      <rect x="66" y="270" width="268" height="14" fill={ACCENT} />
      <rect x="174" y="262" width="52" height="30" rx="8" fill={LUMIERE} />
      <circle cx="200" cy="277" r="5" fill={NUIT} />
      <rect x="20" y="292" width="360" height="4" rx="2" fill={BLEU} />
    </Cadre>
  );
}

/** Le premier capital et les sachets de farine. */
function Farine() {
  return (
    <Cadre>
      <text x="200" y="158" textAnchor="middle" className="ap-dessin-montant" fill={LUMIERE}>80 $</text>
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(${56 + i * 74} 200)`}>
          <path d="M22 18 L12 2 Q33 9 54 2 L44 18 Z" fill={PALE} />
          <path d="M22 22 Q0 38 2 70 Q3 92 20 92 H46 Q63 92 64 70 Q66 38 44 22 Z" fill={BLANC} />
          <rect x="19" y="16" width="28" height="7" rx="3.5" fill={ACCENT} />
        </g>
      ))}
      <rect x="20" y="292" width="360" height="4" rx="2" fill={BLEU} />
    </Cadre>
  );
}

const Ballot = ({ x, y, l, fond, sangle }: { x: number; y: number; l: number; fond: string; sangle: string }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect width={l} height="74" rx="16" fill={fond} />
    <rect x={l * 0.24} width="9" height="74" fill={sangle} />
    <rect x={l * 0.7} width="9" height="74" fill={sangle} />
  </g>
);

/** Des ballots de friperie empilés. */
function Ballots() {
  return (
    <Cadre>
      <Ballot x={28} y={218} l={166} fond={ACCENT} sangle={NUIT} />
      <Ballot x={202} y={218} l={170} fond={PALE} sangle={BLEU} />
      <Ballot x={66} y={140} l={176} fond={BLANC} sangle={ACCENT} />
      <Ballot x={250} y={140} l={96} fond={BLEU} sangle={PALE} />
      <Ballot x={118} y={62} l={150} fond={LUMIERE} sangle={NUIT} />
      <rect x="20" y="292" width="360" height="4" rx="2" fill={ACCENT} />
    </Cadre>
  );
}

/** Le cahier qui n'existe pas : un contour en pointillé, des ventes éparpillées. */
function Absent() {
  const points = [[52, 70], [84, 152], [40, 214], [70, 268], [334, 48], [362, 128], [326, 196], [356, 262]];
  return (
    <Cadre>
      <g fill="none" stroke={BLANC} strokeWidth="4" strokeDasharray="4 12" strokeLinecap="round">
        <rect x="118" y="26" width="164" height="260" rx="16" />
        {[88, 128, 168, 208, 248].map((y) => <path key={y} d={`M146 ${y}H254`} />)}
      </g>
      {points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 8 : 13} fill={i % 3 ? PALE : LUMIERE} />)}
    </Cadre>
  );
}

/** Le même cahier, tenu : deux colonnes et leur total. */
function Bilan() {
  return (
    <Cadre>
      <rect x="60" y="26" width="280" height="260" rx="16" fill={BLANC} />
      <rect x="198" y="26" width="4" height="260" fill={BLEU} />
      {[[82, 88], [218, 100]].map(([x, l]) => (
        <g key={x}>
          <rect x={x} y="52" width="56" height="12" rx="6" fill={BLEU} />
          {[92, 124, 156, 188].map((y, i) => (
            <g key={y}>
              <rect x={x} y={y} width={l - 40 - (i % 2) * 14} height="8" rx="4" fill={PALE} />
              <rect x={x + l - 26} y={y} width="26" height="8" rx="4" fill={ACCENT} />
            </g>
          ))}
          <rect x={x} y="222" width={l} height="4" fill={NUIT} />
          <rect x={x} y="238" width={l} height="16" rx="8" fill={LUMIERE} />
        </g>
      ))}
    </Cadre>
  );
}

/** Le cahier devenu téléphone, avec le symbole officiel. */
function Outil() {
  return (
    <Cadre>
      <rect x="118" y="10" width="164" height="300" rx="28" fill={NUIT} />
      <rect x="128" y="20" width="144" height="280" rx="19" fill={BLANC} />
      <image href="/images/logo/logo-icon.svg" x="158" y="30" width="84" height="84" />
      {[126, 154, 182].map((y, i) => (
        <g key={y}>
          <rect x="146" y={y} width={54 - i * 8} height="9" rx="4.5" fill={PALE} />
          <rect x="222" y={y} width="32" height="9" rx="4.5" fill={ACCENT} />
        </g>
      ))}
      <rect x="146" y="208" width="108" height="3" fill={NUIT} />
      <rect x="146" y="226" width="108" height="42" rx="21" fill={BLEU} />
      <path d="M187 247l9 9 17-18" fill="none" stroke={BLANC} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </Cadre>
  );
}

/** Un dessin par chapitre, dans l'ordre. */
export const DESSINS = [Rideau, Farine, Ballots, Absent, Bilan, Outil];

const PARASOLS = [
  { x: 110, y: 120, r: 150, a: BLEU, b: ACCENT },
  { x: 372, y: 178, r: 118, a: BLANC, b: PALE },
  { x: 640, y: 104, r: 172, a: NUIT, b: BLEU },
  { x: 930, y: 170, r: 128, a: LUMIERE, b: BLANC },
  { x: 1200, y: 116, r: 158, a: ACCENT, b: PALE },
  { x: 1480, y: 172, r: 126, a: BLEU, b: NUIT },
];

/** Une rangée de parasols, coupée par le bas de la section. */
export function Parasols() {
  return (
    <svg viewBox="0 0 1600 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      {PARASOLS.map(({ x, y, r, a, b }) => {
        const h = r * 0.72;
        const bas = y + h;
        const dome = (l: number) => `M${x - l} ${bas}Q${x - l} ${y} ${x} ${y}Q${x + l} ${y} ${x + l} ${bas}Z`;
        return (
          <g key={x}>
            <rect x={x - 4} y={y - 12} width="8" height="320" rx="4" fill="#4a6283" />
            <path d={dome(r)} fill={a} />
            <path d={dome(r * 0.62)} fill={b} />
            <path d={dome(r * 0.22)} fill={a} />
          </g>
        );
      })}
    </svg>
  );
}
