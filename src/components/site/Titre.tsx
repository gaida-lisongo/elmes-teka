import type { ReactNode } from "react";

type Props = {
  /** 1 : titre de page (un seul par page), 2 : section, 3 : sous-partie. */
  niveau?: 1 | 2 | 3;
  children: ReactNode;
  chapeau?: ReactNode;
  id?: string;
  className?: string;
};

export default function Titre({ niveau = 2, children, chapeau, id, className = "" }: Props) {
  const Balise = `h${niveau}` as const;
  return (
    <div className={className}>
      <Balise id={id} className={`st-titre st-titre--${niveau}`}>
        {children}
      </Balise>
      {chapeau && <p className="st-chapeau">{chapeau}</p>}
    </div>
  );
}
