import React from "react";
import Link from "next/link";

interface EmptyStateAction {
  label: string;
  /** Navigation (utilisable depuis une page serveur). */
  href?: string;
  /** Action côté client (composant client uniquement). */
  onClick?: () => void;
}

interface EmptyStateProps {
  /** Ce qui manque, en peu de mots : « Aucun article ». */
  title: string;
  /** Une phrase qui dit quoi faire : « Ajoutez votre premier article pour pouvoir le vendre. » */
  description: string;
  action?: EmptyStateAction;
  className?: string;
}

const actionClasses =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-500 px-5 py-3 text-body font-medium text-white shadow-theme-xs transition hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500";

/** État vide : titre, phrase d'aide et bouton d'action. Aucune illustration. */
export default function EmptyState({
  title,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center px-4 py-10 text-center ${className}`}
    >
      <h3 className="text-value font-semibold text-gray-800 dark:text-white/90">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-body text-gray-500 dark:text-gray-400">
        {description}
      </p>
      {action &&
        (action.href ? (
          <Link href={action.href} className={`mt-5 ${actionClasses}`}>
            {action.label}
          </Link>
        ) : (
          <button
            type="button"
            onClick={action.onClick}
            className={`mt-5 ${actionClasses}`}
          >
            {action.label}
          </button>
        ))}
    </div>
  );
}
