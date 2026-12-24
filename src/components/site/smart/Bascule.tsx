"use client";

type Props<T extends string> = { libelle: string; choix: readonly { cle: T; nom: string }[]; valeur: T; onChange: (cle: T) => void };

/** Choix court entre deux ou trois valeurs (devise, période). */
export default function Bascule<T extends string>({ libelle, choix, valeur, onChange }: Props<T>) {
  return (
    <div className="st-bascule" role="group" aria-label={libelle}>
      {choix.map(({ cle, nom }) => (
        <button key={cle} type="button" aria-pressed={cle === valeur} onClick={() => onChange(cle)}>
          {nom}
        </button>
      ))}
    </div>
  );
}
