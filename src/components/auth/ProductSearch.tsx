"use client";

import { useEffect, useRef, useState } from "react";
import Input from "@/components/form/input/InputField";
import { getSaleProducts } from "@/actions/workspace.actions";
import Money from "@/components/common/Money";
import { PlusIcon } from "@/icons";
import {
  isCurrency,
  matchesPreference,
  type CurrencyPreference,
} from "@/lib/utils/money";

export interface ProductResult {
  id: string;
  designation: string;
  code: string;
  price: Array<{ amount: number; currency: string }>;
  photo: string | null;
  quantity: number;
}

interface ProductSearchProps {
  slug: string;
  selectedIds: string[];
  onAdd: (product: ProductResult) => void;
  /** USD ou CDF : seul le prix dans cette devise (jamais converti) ; « ALL » : tous les prix existants. */
  currency?: CurrencyPreference;
}

export default function ProductSearch({
  slug,
  selectedIds,
  onAdd,
  currency = "ALL",
}: ProductSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ProductResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      setIsLoading(true);
      const r = await getSaleProducts(slug, query);
      if (r.success) {
        setResults(r.data.filter((p: ProductResult) => !selectedIds.includes(p.id)));
        setMessage(r.data.length ? "" : "Aucun produit trouvé.");
      } else {
        setResults([]);
        setMessage(r.message);
      }
      setIsLoading(false);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query, slug, selectedIds]);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Input
            type="text"
            id="product-search"
            ariaLabel="Rechercher un article par nom ou code"
            placeholder="Rechercher un article par nom ou code"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {isLoading && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-body text-gray-500">
              ...
            </span>
          )}
        </div>
      </div>

      {results.length > 0 && (
        <div className="max-h-80 space-y-1 overflow-y-auto rounded-xl border border-gray-200 dark:border-gray-700">
          {results.map((p) => {
            const prices = (p.price ?? []).filter((x) =>
              matchesPreference(x.currency, currency),
            );
            const missing = currency !== "ALL" && prices.length === 0;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onAdd(p)}
                disabled={missing}
                className="flex min-h-11 w-full items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-white/[0.03]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-500 dark:bg-brand-500/10">
                  {p.photo ? (
                    <img src={p.photo} alt="" className="h-10 w-10 rounded-lg object-cover" />
                  ) : (
                    <span className="text-body font-bold">{p.code?.slice(0, 2) || "PR"}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="truncate text-body font-medium text-gray-800 dark:text-white/90">
                    {p.designation}
                  </p>
                  <p className="text-body text-gray-500">
                    {p.code} — Stock : {p.quantity}
                  </p>
                </div>
                <div className="text-right">
                  {missing ? (
                    <p className="text-body text-gray-500">
                      Pas de prix en {currency}
                    </p>
                  ) : prices.length ? (
                    prices.map((x) =>
                      isCurrency(x.currency) ? (
                        <p
                          key={x.currency}
                          className="text-body font-semibold text-gray-800 dark:text-white/90"
                        >
                          <Money amount={x.amount} currency={x.currency} />
                        </p>
                      ) : null,
                    )
                  ) : (
                    <p className="text-body text-gray-500">Pas de prix</p>
                  )}
                </div>
                {!missing && <PlusIcon className="text-brand-500" />}
              </button>
            );
          })}
        </div>
      )}

      {!isLoading && message && query.trim().length >= 2 && results.length === 0 && (
        <p className="text-body text-gray-500">{message}</p>
      )}
    </div>
  );
}