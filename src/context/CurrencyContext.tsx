"use client";

import type React from "react";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  CURRENCY_COOKIE,
  DEFAULT_PREFERENCE,
  currenciesFor,
  isCurrencyPreference,
  type Currency,
  type CurrencyPreference,
} from "@/lib/utils/money";

type CurrencyContextType = {
  /** Monnaie de travail : "USD" | "CDF" | "ALL". */
  preference: CurrencyPreference;
  /** Devises couvertes : ["USD"], ["CDF"] ou ["USD", "CDF"]. */
  currencies: Currency[];
  setPreference: (preference: CurrencyPreference) => void;
  /** Alias de `preference` (ancienne API). Peut valoir "ALL". */
  currency: CurrencyPreference;
  /** Alias de `setPreference` (ancienne API). */
  setCurrency: (preference: CurrencyPreference) => void;
};

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function readCookie(): CurrencyPreference | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${CURRENCY_COOKIE}=`));
  const value = match?.split("=")[1];
  return isCurrencyPreference(value) ? value : null;
}

export const CurrencyProvider: React.FC<{
  children: React.ReactNode;
  /** Valeur lue côté serveur dans le cookie : évite tout clignotement. */
  initialPreference?: CurrencyPreference;
}> = ({ children, initialPreference = DEFAULT_PREFERENCE }) => {
  const router = useRouter();
  const [preference, setPreferenceState] = useState<CurrencyPreference>(initialPreference);

  // Relit le cookie côté client au retour sur l'onglet (choix fait dans un autre onglet).
  useEffect(() => {
    const syncFromCookie = () => {
      const stored = readCookie();
      if (stored) setPreferenceState(stored);
    };
    window.addEventListener("focus", syncFromCookie);
    return () => window.removeEventListener("focus", syncFromCookie);
  }, []);

  const setPreference = useCallback(
    (next: CurrencyPreference) => {
      setPreferenceState(next);
      document.cookie = `${CURRENCY_COOKIE}=${next}; path=/; max-age=${ONE_YEAR_SECONDS}; SameSite=Lax`;
      // Les pages serveur relisent le cookie pour filtrer leurs données.
      router.refresh();
    },
    [router],
  );

  return (
    <CurrencyContext.Provider
      value={{
        preference,
        currencies: currenciesFor(preference),
        setPreference,
        currency: preference,
        setCurrency: setPreference,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
};

const fallback: CurrencyContextType = {
  preference: DEFAULT_PREFERENCE,
  currencies: currenciesFor(DEFAULT_PREFERENCE),
  setPreference: () => {},
  currency: DEFAULT_PREFERENCE,
  setCurrency: () => {},
};

/** Hors `CurrencyProvider`, retourne « ALL » (pas d'erreur). */
export const useCurrency = (): CurrencyContextType =>
  useContext(CurrencyContext) ?? fallback;
