import type { ReactNode } from "react";
import Image from "next/image";
import Money from "@/components/common/Money";
import { cx, initials } from "@/components/console/ui";
import { BellIcon } from "@/icons";
import { DEMO } from "@/content/site/accueil";
import type { Montants } from "./calculs";
import "./ecrans.css";

/*
 * Petites briques des écrans animés. Elles reprennent celles de components/console/ui.tsx, sans leurs
 * variantes « dark: » : ces écrans restent clairs même si le visiteur a choisi le thème sombre dans son espace.
 */

export function EnTeteApp({ espace, action }: { espace?: "Espace vendeur" | "Espace entrepreneur"; action?: ReactNode }) {
  return (
    <div className="flex shrink-0 items-center gap-2.5 px-4 pb-3 pt-2">
      <Image src="/images/logo/symbole-couleur.svg" alt="" width={28} height={28} className="h-7 w-7" />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="text-sm font-medium text-gray-900">ELMES-TEKA</p>
        {espace && <p className="text-[11px] text-gray-600">{espace}</p>}
      </div>
      <Mention />
      {action}
    </div>
  );
}

/** Toujours visible : ce sont des données inventées. */
export function Mention() {
  return <span className="rounded-full bg-white px-2.5 py-1 text-xs text-gray-700 ring-1 ring-inset ring-gray-300">{DEMO.mention}</span>;
}

const TON = {
  succes: ["bg-success-50 text-success-700 ring-success-200", "bg-success-500"],
  attente: ["bg-warning-50 text-warning-700 ring-warning-200", "bg-warning-500"],
  erreur: ["bg-error-50 text-error-700 ring-error-200", "bg-error-500"],
  neutre: ["bg-gray-50 text-gray-600 ring-gray-200", "bg-gray-400"],
} as const;

export function Pastille({ ton, children }: { ton: keyof typeof TON; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset", TON[ton][0])}>
      <span className={cx("h-1.5 w-1.5 rounded-full", TON[ton][1])} />
      {children}
    </span>
  );
}

export function Initiales({ nom, className = "h-10 w-10 text-xs" }: { nom: string; className?: string }) {
  return (
    <span aria-hidden="true" className={cx("flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-600", className)}>
      {initials(nom)}
    </span>
  );
}

/** Tête du panneau de l'application (Drawer) sur téléphone : poignée, titre, précision. */
export function TeteFeuille({ titre, detail }: { titre: string; detail?: string }) {
  return (
    <div className="shrink-0">
      <span aria-hidden="true" className="mx-auto mt-2.5 block h-1.5 w-10 rounded-full bg-gray-200" />
      <div className="mx-4 border-b border-gray-100 pb-3 pt-2.5">
        <p className="text-xl font-light tracking-tight text-gray-900">{titre}</p>
        {detail && <p className="mt-0.5 text-[13px] text-gray-500">{detail}</p>}
      </div>
    </div>
  );
}

/** « Étape 2 sur 3 » : barre et pastilles du panneau « Nouvelle vente ». */
export function Etapes({ courante, noms }: { courante: number; noms: string[] }) {
  return (
    <div>
      <div className="flex justify-between text-xs text-gray-500">
        <span>
          Étape {courante} sur {noms.length}
        </span>
        <span className="num">{Math.round((courante / noms.length) * 100)}%</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100">
        <div className="h-full origin-left rounded-full bg-brand-500" style={{ transform: `scaleX(${courante / noms.length})` }} />
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {noms.map((n, i) => (
          <span
            key={n}
            className={cx(
              "inline-flex gap-1.5 rounded-full px-2.5 py-1 text-xs",
              i + 1 === courante ? "bg-brand-500 text-white" : i + 1 < courante ? "bg-brand-50 text-brand-600" : "bg-gray-100 text-gray-500",
            )}
          >
            <span>{i + 1}</span>
            {n}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Cloche du patron. La classe `cloche-nombre` permet d'animer la pastille. */
export function Cloche({ nombre }: { nombre: number }) {
  return (
    <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white text-gray-600">
      <BellIcon aria-hidden="true" className="h-5 w-5" />
      {nombre > 0 && (
        <span className="cloche-nombre absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1 text-[11px] font-medium text-white ring-2 ring-white">
          {nombre}
          <span className="sr-only"> à traiter</span>
        </span>
      )}
    </span>
  );
}

/** Carte bleue de la console : le chiffre important de l'écran. */
export function CarteBleue({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx("relative shrink-0 overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-800 p-5 text-white", className)}>
      <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/10" />
      <div className="relative">{children}</div>
    </div>
  );
}

/** Un total par devise, jamais additionnés : la première en grand, l'autre en retrait. */
export function MontantsParDevise({ montants, secondaire = "text-xs" }: { montants: Montants; secondaire?: string }) {
  const lignes = (["USD", "CDF"] as const).filter((d) => montants[d] !== undefined);
  return (
    <span className="flex flex-col">
      {lignes.map((d, i) => (
        <span key={d} className={i > 0 ? cx("mt-1", secondaire) : undefined}>
          <Money amount={montants[d] ?? 0} currency={d} />
        </span>
      ))}
    </span>
  );
}

/** « Dépenses du jour » et « Résultat du jour », en bas de la carte bleue. */
export function CaseBleue({ titre, detail, children }: { titre: string; detail: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
      <p className="text-xs text-white/85">{titre}</p>
      <div className="num mt-1 text-[17px] font-light">{children}</div>
      <p className="mt-0.5 text-[11px] text-white/85">{detail}</p>
    </div>
  );
}

export const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;
