"use client";

import type React from "react";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  CURRENCY_COOKIE,
  DEFAULT_CURRENCY,
  isCurrency,
  isValidRate,
  type Currency,
} from "@/lib/utils/money";

type CurrencyContextType = {
  /** Devise d'affichage choisie. */
  currency: Currency;
  /** Taux par défaut (CDF pour 1 USD) fourni par le layout ; 0 si absent. */
  rate: number;
  setCurrency: (currency: Currency) => void;
  toggleCurrency: () => void;
};

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function readCookie(): Currency | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${CURRENCY_COOKIE}=`));
  const value = match?.split("=")[1];
  return isCurrency(value) ? value : null;
}

export const CurrencyProvider: React.FC<{
  children: React.ReactNode;
  /** Valeur lue côté serveur dans le cookie : évite tout clignotement. */
  initialCurrency?: Currency;
  initialRate?: number;
}> = ({ children, initialCurrency = DEFAULT_CURRENCY, initialRate = 0 }) => {
  const router = useRouter();
  const [currency, setCurrencyState] = useState<Currency>(initialCurrency);

  // Relit le cookie côté client au retour sur l'onglet (choix fait dans un autre onglet).
  useEffect(() => {
    const syncFromCookie = () => {
      const stored = readCookie();
      if (stored) setCurrencyState(stored);
    };
    window.addEventListener("focus", syncFromCookie);
    return () => window.removeEventListener("focus", syncFromCookie);
  }, []);

  const setCurrency = useCallback(
    (next: Currency) => {
      setCurrencyState(next);
      document.cookie = `${CURRENCY_COOKIE}=${next}; path=/; max-age=${ONE_YEAR_SECONDS}; SameSite=Lax`;
      // Les pages serveur relisent le cookie pour afficher la bonne devise.
      router.refresh();
    },
    [router],
  );

  const toggleCurrency = useCallback(() => {
    setCurrency(currency === "USD" ? "CDF" : "USD");
  }, [currency, setCurrency]);

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        rate: isValidRate(initialRate) ? initialRate : 0,
        setCurrency,
        toggleCurrency,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
};

const fallback: CurrencyContextType = {
  currency: DEFAULT_CURRENCY,
  rate: 0,
  setCurrency: () => {},
  toggleCurrency: () => {},
};

/** Hors `CurrencyProvider`, retourne la devise par défaut sans taux (pas d'erreur). */
export const useCurrency = (): CurrencyContextType =>
  useContext(CurrencyContext) ?? fallback;
