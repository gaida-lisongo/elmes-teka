import type { ReactNode } from "react";

type Props = {
  /** 1 : titre de page (un seul par page), 2 : section, 3 : sous-partie. */
  niveau?: 1 | 2 | 3;
  children: ReactNode;
  /** Titre sur deux tons : le second ton commence à ce morceau du texte. */
  coupe?: string;
  /** Très grand titre, pour l'ouverture d'une page. */
  geant?: boolean;
  chapeau?: ReactNode;
  id?: string;
  className?: string;
};

export default function Titre({ niveau = 2, children, coupe, geant = false, chapeau, id, className = "" }: Props) {
  const Balise = `h${niveau}` as const;
  const i = coupe && typeof children === "string" ? children.indexOf(coupe) : -1;
  return (
    <div className={className}>
      <Balise id={id} className={`st-titre st-titre--${niveau}${geant ? " st-titre--geant" : ""}`}>
        {i > 0 ? (
          <>
            {(children as string).slice(0, i)}
            <span className="st-ton">{(children as string).slice(i)}</span>
          </>
        ) : (
          children
        )}
      </Balise>
      {chapeau && <p className="st-chapeau">{chapeau}</p>}
    </div>
  );
}
