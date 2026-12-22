import type { CSSProperties, ReactNode } from "react";
import { cx } from "@/components/console/ui";
import "./ecrans.css";

interface Props {
  children: ReactNode;
  /** Heure affichée en haut : elle suit le jour qui tombe. */
  heure?: string;
  /** Hauteur CSS du téléphone (41rem par défaut). En dessous de 38rem, certains écrans sont coupés. */
  hauteur?: string;
  className?: string;
}

/** Téléphone neutre, sans marque. Prend la largeur disponible, 24rem au plus. */
export default function CadreTelephone({ children, heure = "16:40", hauteur, className }: Props) {
  return (
    <div className={cx("ec-telephone", className)} style={hauteur ? ({ "--ec-hauteur": hauteur } as CSSProperties) : undefined}>
      <div className="ec-telephone-vitre">
        <div className="ec-telephone-barre" aria-hidden="true">
          {heure}
        </div>
        <div className="min-h-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
