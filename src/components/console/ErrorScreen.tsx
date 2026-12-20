import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Outfit } from "next/font/google";
import { cx, pillButton } from "@/components/console/ui";

/*
 * Pages d'erreur au langage du kit console (DESIGN-SYSTEM.md) : fond teinté bleu confiance,
 * panneau blanc arrondi, grand code en graisse fine, une action primaire en pilule.
 * Deux variantes :
 * - `full`   : écran entier, hors de toute coque (404 globale, erreur racine) ;
 * - `inline` : panneau dans la coque Tenant ou admin (la navigation reste visible).
 * Utilisable côté serveur comme dans un error.tsx client (aucun hook).
 */
const outfit = Outfit({ subsets: ["latin"], weight: ["300", "400", "500"], display: "swap" });

export interface ErrorAction {
  label: string;
  href?: string;
  onClick?: () => void;
}

export default function ErrorScreen({
  code,
  title,
  hint,
  primary,
  secondary,
  reference,
  icon,
  variant = "full",
}: {
  /** « 404 », « 500 »… affiché en très grand. */
  code: string;
  title: string;
  hint?: ReactNode;
  primary?: ErrorAction;
  secondary?: ErrorAction;
  /** Référence technique à communiquer au support (digest Next.js). */
  reference?: string;
  icon?: ReactNode;
  variant?: "full" | "inline";
}) {
  const action = (a: ErrorAction, kind: "primary" | "ghost") => {
    const cls = kind === "primary" ? cx(pillButton.primary, "justify-center pl-5") : cx(pillButton.ghost, "justify-center");
    return a.href ? (
      <Link href={a.href} className={cls}>
        {a.label}
      </Link>
    ) : (
      <button type="button" onClick={a.onClick} className={cls}>
        {a.label}
      </button>
    );
  };

  const panel = (
    <section
      aria-labelledby="erreur-titre"
      className="platform-rise relative w-full max-w-xl overflow-hidden rounded-[32px] bg-white p-8 text-center shadow-[0_1px_2px_rgba(16,43,80,0.04),0_24px_60px_-28px_rgba(16,43,80,0.35)] dark:bg-white/[0.04] dark:shadow-none sm:p-12"
    >
      <span aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-brand-25 dark:bg-brand-500/10" />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-28 -left-16 h-64 w-64 rounded-full bg-[#EAF2FF] dark:bg-brand-400/[0.06]" />

      <div className="relative">
        {icon && (
          <span className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-brand-25 text-brand-500 dark:bg-white/10 dark:text-brand-300 [&_svg]:h-6 [&_svg]:w-6">
            {icon}
          </span>
        )}
        <p className="num bg-gradient-to-br from-brand-500 via-[#2F74E0] to-brand-800 bg-clip-text text-[88px] font-light leading-none tracking-tight text-transparent sm:text-[120px] dark:from-brand-300 dark:to-brand-400">
          {code}
        </p>
        <h1 id="erreur-titre" className="mt-4 text-[26px] font-light leading-tight text-gray-900 dark:text-white sm:text-[30px]">
          {title}
        </h1>
        {hint && <p className="mx-auto mt-3 max-w-md text-[15px] text-gray-500 dark:text-gray-400">{hint}</p>}

        {(primary || secondary) && (
          <div className="mt-8 flex flex-col-reverse items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            {secondary && action(secondary, "ghost")}
            {primary && action(primary, "primary")}
          </div>
        )}

        {reference && (
          <p className="mt-6 text-xs text-gray-400 dark:text-gray-500">
            Référence à communiquer au support : <span className="font-mono">{reference}</span>
          </p>
        )}
      </div>
    </section>
  );

  if (variant === "inline") {
    return <div className="flex min-h-[60vh] items-center justify-center py-6">{panel}</div>;
  }

  return (
    <main className={cx(outfit.className, "platform-console flex min-h-screen flex-col items-center justify-center gap-8 px-4 py-10")}>
      <Link href="/" className="flex items-center gap-2.5 rounded-full bg-white py-1.5 pl-1.5 pr-4 shadow-[0_1px_2px_rgba(16,43,80,0.06)] dark:bg-white/[0.06]">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-25 dark:bg-white/10">
          <Image src="/images/logo/symbole-couleur.svg" alt="" width={24} height={24} />
        </span>
        <span className="text-[15px] font-medium text-gray-900 dark:text-white">ELMES-TEKA</span>
      </Link>
      {panel}
      <p className="text-xs text-gray-500 dark:text-gray-400">© {new Date().getFullYear()} ELMES · Conçu en République démocratique du Congo</p>
    </main>
  );
}
