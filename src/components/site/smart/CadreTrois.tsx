import { Children, type ReactNode } from "react";
import Apparait from "./Apparait";

/** Cadre arrondi qui réunit trois `CartePhoto` dans une section nuit. */
export default function CadreTrois({ children }: { children: ReactNode }) {
  return (
    <div className="st-cadre-trois">
      {Children.map(children, (carte, i) => (
        <Apparait retard={i * 0.09}>{carte}</Apparait>
      ))}
    </div>
  );
}
