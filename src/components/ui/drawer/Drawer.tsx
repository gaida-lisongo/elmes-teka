"use client";

import React, { useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "@/icons";
import { ProgressBar } from "@/components/ui/spinner/Spinner";

export interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  size?: "lg" | "xl";
  /** Action en cours : barre de progression, contenu non cliquable, fermeture bloquée. */
  loading?: boolean;
}

/**
 * Panneau de formulaire : glisse depuis la droite sur ordinateur (pleine hauteur),
 * feuille ancrée en bas de l'écran sur mobile. À préférer partout au Modal centré.
 */
export default function Drawer({
  isOpen,
  onClose,
  title,
  description,
  children,
  className = "",
  size = "lg",
  loading = false,
}: DrawerProps) {
  const close = useCallback(() => {
    if (!loading) onClose();
  }, [loading, onClose]);

  const handleEscape = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    },
    [close]
  );

  useEffect(() => {
    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, handleEscape]);

  // Rendu hors de l'arbre de la page : un parent avec transform ou backdrop-filter (coque floutée de la console)
  // deviendrait sinon le repère du « fixed » et décalerait le panneau.
  if (!isOpen || typeof document === "undefined") return null;

  const sizeClass = size === "xl" ? "sm:max-w-2xl" : "sm:max-w-lg";

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-end justify-center sm:items-stretch sm:justify-end">
      <div className="drawer-backdrop-in fixed inset-0 bg-brand-950/35 backdrop-blur-[3px]" onClick={close} />

      <div
        role="dialog"
        aria-modal="true"
        aria-busy={loading}
        aria-label={title}
        className={`drawer-panel-in relative flex max-h-[92vh] max-h-[92dvh] w-full ${sizeClass} flex-col overflow-hidden rounded-t-[28px] bg-white shadow-[0_-20px_60px_-20px_rgba(16,43,80,0.45)] dark:bg-[#0B1628] dark:ring-1 dark:ring-white/[0.06] sm:m-3 sm:h-[calc(100dvh-1.5rem)] sm:max-h-none sm:rounded-[28px] sm:shadow-[0_30px_80px_-20px_rgba(16,43,80,0.5)] ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        {loading && <ProgressBar className="absolute left-0 top-0 z-20" />}

        {/* Poignée (mobile) */}
        <span aria-hidden="true" className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-gray-200 dark:bg-white/15 sm:hidden" />

        <div className="flex items-start justify-between gap-4 px-5 pb-4 pt-3 sm:px-7 sm:pt-6">
          <div className="min-w-0 flex-1">
            <h3 className="text-xl font-light tracking-tight text-gray-900 dark:text-white sm:text-2xl">{title}</h3>
            {description && (
              <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-gray-500 dark:text-gray-400">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={close}
            disabled={loading}
            aria-label="Fermer"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500 transition hover:rotate-90 hover:bg-gray-200 hover:text-gray-800 disabled:opacity-50 dark:bg-white/[0.06] dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white [&_svg]:h-5 [&_svg]:w-5"
          >
            <CloseIcon />
          </button>
        </div>
        <div className="mx-5 h-px shrink-0 bg-gray-100 dark:bg-white/[0.06] sm:mx-7" />

        <div className={`flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6 ${loading ? "pointer-events-none opacity-60" : ""}`}>
          {children}
        </div>
      </div>
    </div>,
    // Dans la console, on reste sous .platform-console (sans filtre) pour garder sa police.
    document.querySelector(".platform-console") ?? document.body
  );
}
