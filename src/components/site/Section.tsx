import type { ComponentProps } from "react";

type Props = ComponentProps<"section"> & { fond?: "blanc" | "clair" | "nuit" };

/** Bande pleine largeur avec contenu centré et marges communes. */
export default function Section({ fond = "blanc", className = "", children, ...props }: Props) {
  return (
    <section className={`st-section st-section--${fond} ${className}`.trim()} {...props}>
      <div className="st-conteneur">{children}</div>
    </section>
  );
}
