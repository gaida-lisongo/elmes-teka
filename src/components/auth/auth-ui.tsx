import type { ReactNode } from "react";
import { cx, pillButton } from "@/components/console/ui";
import { EyeCloseIcon, EyeIcon } from "@/icons";

/* Briques communes aux pages de connexion, d'inscription et de récupération (kit console). */

export const authButton = {
  primary: cx(pillButton.primary, "h-12 justify-center pl-5"),
  ghost: cx(pillButton.ghost, "h-12 justify-center ring-gray-200"),
};

export const authLink =
  "inline-flex min-h-11 items-center font-medium text-brand-600 underline underline-offset-2 hover:text-brand-700 dark:text-brand-300";

/** Panneau blanc arrondi qui porte le formulaire. */
export function AuthPanel({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  return (
    <section className="platform-rise w-full rounded-[26px] bg-white p-6 shadow-[0_1px_2px_rgba(16,43,80,0.04),0_24px_60px_-28px_rgba(16,43,80,0.35)] dark:bg-white/[0.04] dark:shadow-none sm:rounded-[32px] sm:p-10">
      <header className="mb-7">
        <h1 className="text-[28px] font-light leading-tight tracking-tight text-gray-900 dark:text-white sm:text-[34px]">{title}</h1>
        <p className="mt-2 text-[15px] text-gray-500 dark:text-gray-400">{subtitle}</p>
      </header>
      {children}
    </section>
  );
}

export function FormError({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p role="alert" className={cx("rounded-2xl bg-error-50 px-4 py-3 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-400", className)}>
      {children}
    </p>
  );
}

/** Bouton œil, à placer dans un conteneur relatif qui n'entoure que le champ de 48 px. */
export function PasswordToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  const Icon = shown ? EyeIcon : EyeCloseIcon;
  return (
    <button
      type="button"
      onClick={onToggle}
      className="absolute right-1 top-0.5 z-30 inline-flex size-11 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-brand-500"
      aria-label={shown ? "Masquer le mot de passe" : "Afficher le mot de passe"}
      aria-pressed={shown}
    >
      <Icon aria-hidden="true" className="h-5 w-5 fill-gray-500 dark:fill-gray-400" />
    </button>
  );
}
