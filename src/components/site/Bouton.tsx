import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import { ArrowRightIcon } from "@/icons";

type Commun = {
  /**
   * principal : orange, une seule fois par écran.
   * nuit : pilule sombre avec flèche (blanche dans une section nuit).
   * secondaire : contour. lien : texte souligné.
   */
  variante?: "principal" | "nuit" | "secondaire" | "lien";
  compact?: boolean;
};

type Props = Commun &
  (
    | ComponentProps<typeof Link>
    | (ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined })
  );

/** Lien si `href` est fourni, bouton sinon. */
export default function Bouton({ variante = "principal", compact = false, className = "", children, ...props }: Props) {
  const classes = `st-bouton st-bouton--${variante}${compact ? " st-bouton--compact" : ""} ${className}`.trim();
  const contenu = (
    <>
      {children}
      {variante === "nuit" && (
        <span className="st-bouton-fleche" aria-hidden="true">
          <ArrowRightIcon />
        </span>
      )}
    </>
  );
  if (props.href !== undefined) return <Link className={classes} {...props}>{contenu}</Link>;
  return <button type="button" className={classes} {...props}>{contenu}</button>;
}
