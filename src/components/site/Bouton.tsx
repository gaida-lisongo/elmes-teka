import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

type Commun = {
  /** principal : la seule couleur d'action du site public. */
  variante?: "principal" | "secondaire" | "lien";
  compact?: boolean;
};

type Props = Commun &
  (
    | ComponentProps<typeof Link>
    | (ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined })
  );

/** Lien si `href` est fourni, bouton sinon. */
export default function Bouton({ variante = "principal", compact = false, className = "", ...props }: Props) {
  const classes = `st-bouton st-bouton--${variante}${compact ? " st-bouton--compact" : ""} ${className}`.trim();
  if (props.href !== undefined) return <Link className={classes} {...props} />;
  return <button type="button" className={classes} {...props} />;
}
