import Image from "next/image";
import Link from "next/link";
import { Outfit } from "next/font/google";
import React from "react";

import { ThemeToggleButton } from "@/components/common/ThemeToggleButton";
import { cx, pillButton } from "@/components/console/ui";
import { ThemeProvider } from "@/context/ThemeContext";
import { AngleLeftIcon } from "@/icons";

const outfit = Outfit({ subsets: ["latin"], weight: ["300", "400", "500", "600"], display: "swap" });

const POINTS = [
  "Voyez ce qui se vend, même à distance.",
  "Le classement de vos clients montre qui achète le plus.",
  "Toutes vos opérations dans un seul journal.",
];

/** Coque des pages de compte : fond teinté du kit, formulaire à gauche, argumentaire à droite. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <div className={cx(outfit.className, "platform-console auth-kit flex min-h-dvh flex-col gap-5 px-4 py-4 sm:px-6 sm:py-6")}>
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2">
          <Link href="/" className="flex h-11 items-center gap-2.5 rounded-full bg-white pl-1.5 pr-4 shadow-[0_1px_2px_rgba(16,43,80,0.06)] dark:bg-white/[0.06]">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-25 dark:bg-white/10">
              <Image src="/images/logo/symbole-couleur.svg" alt="" width={22} height={22} priority />
            </span>
            <span className="text-[15px] font-medium text-gray-900 dark:text-white">ELMES-TEKA</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/" aria-label="Retour à l'accueil" className={cx(pillButton.ghost, "px-3.5 sm:px-5")}>
              <AngleLeftIcon aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">Retour à l&apos;accueil</span>
              <span className="sm:hidden">Accueil</span>
            </Link>
            <ThemeToggleButton />
          </div>
        </header>

        <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="mx-auto w-full min-w-0 max-w-2xl">{children}</div>

          <aside className="relative hidden self-stretch overflow-hidden rounded-[32px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-400 p-10 text-white shadow-[0_20px_40px_-18px_rgba(18,74,153,0.75)] lg:flex lg:flex-col lg:justify-center">
            <span aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-white/10" />
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-28 -left-12 h-72 w-72 rounded-full bg-white/[0.07]" />
            <div className="relative">
              <p className="text-sm text-white/80">Conçu en République démocratique du Congo</p>
              <p className="mt-3 text-[34px] font-light leading-tight tracking-tight">La gestion commerciale des TPE, PME et activités informelles congolaises.</p>
              <ul className="mt-8 space-y-3">
                {POINTS.map((point) => (
                  <li key={point} className="rounded-full bg-white/10 px-5 py-3 text-sm ring-1 ring-white/15">
                    {point}
                  </li>
                ))}
              </ul>
              <div className="mt-8 rounded-[26px] bg-white/10 p-5 ring-1 ring-white/15">
                <p className="text-[44px] font-light leading-none tracking-tight">19 %</p>
                <p className="mt-2 text-sm leading-6 text-white/85">
                  Parmi les MPME congolaises déjà numérisées de l&apos;enquête, seules 19 % ont un logiciel de gestion des stocks.
                </p>
                <p className="mt-2 text-xs text-white/70">MicroSave 2025</p>
              </div>
            </div>
          </aside>
        </main>
      </div>
    </ThemeProvider>
  );
}
