"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import Money from "@/components/common/Money";
import ActionMenu from "@/components/console/ActionMenu";
import MoneyFigure from "@/components/console/MoneyFigure";
import { Avatar, Empty, Panel, Segmented, StatusPill, cx, list, type Tone } from "@/components/console/ui";
import { Drawer } from "@/components/ui/drawer";
import { useCurrency } from "@/context/CurrencyContext";
import { BoxCubeIcon } from "@/icons";
import { isCurrency, matchesPreference, type CurrencyLine, type CurrencyPreference } from "@/lib/utils/money";
import { stockLevel, type StockLevel, type StockLine } from "@/lib/stocks/types";

/* Briques partagées des écrans Stocks (vue d'ensemble, exercice côté patron, boutique côté vendeur). */

export const LEVEL: Record<StockLevel, { tone: Tone; order: number }> = {
  critical: { tone: "error", order: 0 },
  warning: { tone: "warning", order: 1 },
  ok: { tone: "success", order: 2 },
};

export function levelLabel(level: StockLevel, qte: number): string {
  if (level === "critical") return qte === 0 ? "Rupture" : "Stock critique";
  if (level === "warning") return "Stock faible";
  return "Suffisant";
}

export const plural = (n: number, one: string, many: string) => (n > 1 ? many : one);

/** Valeur d'une ligne, une entrée par devise retenue par la préférence (jamais de conversion). */
export function lineValue(line: Pick<StockLine, "prices">, qte: number, pref: CurrencyPreference): CurrencyLine[] {
  return line.prices.filter((p) => isCurrency(p.currency) && matchesPreference(p.currency, pref)).map((p) => ({ amount: p.amount * qte, currency: p.currency }));
}

export function hasPriceIn(line: Pick<StockLine, "prices">, pref: CurrencyPreference): boolean {
  return line.prices.some((p) => isCurrency(p.currency) && matchesPreference(p.currency, pref));
}

/** Quantités par article (toutes boutiques confondues), les `limit` premiers. */
export function quantitiesByProduct(lines: StockLine[], limit = 10): Array<{ label: string; qte: number }> {
  const map = new Map<string, { label: string; qte: number }>();
  for (const l of lines) {
    const cur = map.get(l.productId) ?? { label: l.designation, qte: 0 };
    cur.qte += l.qte;
    map.set(l.productId, cur);
  }
  return [...map.values()].sort((a, b) => b.qte - a.qte).slice(0, limit);
}

/** Libellé court pour l'axe d'un graphique. */
export const shortLabel = (s: string, n = 14) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/* ── Bandeau de message (succès / erreur) ──────────────────────────────────── */
export function Notice({ ok, children, onClose }: { ok: boolean; children: ReactNode; onClose?: () => void }) {
  return (
    <div role="status" aria-live="polite" className={cx("flex items-start justify-between gap-3 rounded-2xl px-4 py-3 text-sm", ok ? "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-400" : "bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-400")}>
      <p>{children}</p>
      {onClose && (
        <button type="button" onClick={onClose} className="shrink-0 text-xs underline">
          Masquer
        </button>
      )}
    </div>
  );
}

/* ── Confirmation dans un Drawer (approuver, rejeter, annuler) ─────────────── */
export function ConfirmDrawer({
  isOpen,
  title,
  description,
  confirmLabel,
  danger = false,
  loading,
  error,
  onCancel,
  onConfirm,
  children,
}: {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  loading: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
  children?: ReactNode;
}) {
  return (
    <Drawer isOpen={isOpen} onClose={onCancel} loading={loading} title={title}>
      <p className={cx("rounded-2xl p-4 text-sm leading-relaxed", danger ? "bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-300" : "bg-brand-25 text-brand-800 dark:bg-brand-500/10 dark:text-brand-200")}>{description}</p>
      {children}
      {error && <p className="mt-4 text-sm text-error-500">{error}</p>}
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} disabled={loading} className="inline-flex h-11 items-center justify-center rounded-full bg-white px-5 text-sm text-gray-700 ring-1 ring-gray-200 transition hover:bg-gray-50 dark:bg-white/[0.05] dark:text-gray-200 dark:ring-white/10">
          Retour
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className={cx("inline-flex h-11 items-center justify-center rounded-full px-5 text-sm font-medium text-white transition disabled:opacity-50", danger ? "bg-error-500 hover:bg-error-600" : "bg-brand-500 hover:bg-brand-600")}
        >
          {loading ? "Patientez…" : confirmLabel}
        </button>
      </div>
    </Drawer>
  );
}

/* ── Fiche d'une ligne de stock ────────────────────────────────────────────── */
function StockLineDrawer({ line, onClose, productHref }: { line: StockLine | null; onClose: () => void; productHref?: (l: StockLine) => string }) {
  const { preference } = useCurrency();
  const level = line ? stockLevel(line.qte, line.seuilCritique) : "ok";
  return (
    <Drawer isOpen={!!line} onClose={onClose} title={line?.designation ?? "Article"} description={line ? [line.storeDesignation, line.code].filter(Boolean).join(" · ") : undefined}>
      {line && (
        <div className="space-y-5">
          <div className="flex items-center gap-4 rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
            <LineThumb line={line} size="lg" />
            <div className="min-w-0">
              <StatusPill tone={LEVEL[level].tone}>{levelLabel(level, line.qte)}</StatusPill>
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">{line.categorie || "Sans catégorie"}</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
              <dt className="text-xs text-gray-500 dark:text-gray-400">Quantité en stock</dt>
              <dd className="num mt-1.5 text-[26px] font-light text-gray-900 dark:text-white">{line.qte.toLocaleString("fr-FR")}</dd>
            </div>
            <div className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
              <dt className="text-xs text-gray-500 dark:text-gray-400">Seuil critique</dt>
              <dd className="num mt-1.5 text-[26px] font-light text-gray-900 dark:text-white">{line.seuilCritique > 0 ? line.seuilCritique.toLocaleString("fr-FR") : "–"}</dd>
            </div>
            <div className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
              <dt className="text-xs text-gray-500 dark:text-gray-400">Prix unitaire</dt>
              <dd className="num mt-1.5 flex flex-col text-[17px] font-light text-gray-900 dark:text-white">
                {line.prices.filter((p) => isCurrency(p.currency)).length === 0 ? <span className="text-sm">Aucun prix</span> : line.prices.map((p) => (isCurrency(p.currency) ? <Money key={p.currency} amount={p.amount} currency={p.currency} /> : null))}
              </dd>
            </div>
            <div className="rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
              <dt className="text-xs text-gray-500 dark:text-gray-400">Valeur du stock</dt>
              <dd className="num mt-1.5 text-[17px] font-light text-gray-900 dark:text-white">
                {hasPriceIn(line, preference) ? <MoneyFigure lines={lineValue(line, line.qte, preference)} secondaryClassName="text-sm" /> : <span className="text-sm">{preference === "ALL" ? "Sans prix" : `Pas de prix en ${preference}`}</span>}
              </dd>
            </div>
          </dl>
          {productHref && (
            <Link href={productHref(line)} className="inline-flex h-11 items-center justify-center rounded-full bg-white px-5 text-sm text-gray-700 ring-1 ring-gray-200 transition hover:bg-gray-50 dark:bg-white/[0.05] dark:text-gray-200 dark:ring-white/10">
              Voir l&apos;article dans le catalogue
            </Link>
          )}
        </div>
      )}
    </Drawer>
  );
}

function LineThumb({ line, size = "md" }: { line: StockLine; size?: "md" | "lg" }) {
  if (line.photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={line.photo} alt="" className={cx("shrink-0 rounded-full object-cover", size === "lg" ? "h-12 w-12" : "h-10 w-10")} />;
  }
  return <Avatar name={line.designation} seed={line.productId} size={size} />;
}

/* ── Panneau « Articles en stock » : filtres + cartes compactes + fiche ───── */
export function StockLinesPanel({
  lines,
  index,
  title = "Articles en stock",
  subtitle,
  showStore = true,
  productHref,
  empty,
}: {
  lines: StockLine[];
  index: number;
  title?: string;
  subtitle?: string;
  showStore?: boolean;
  /** Lien vers le catalogue (patron uniquement). */
  productHref?: (l: StockLine) => string;
  empty: ReactNode;
}) {
  const { preference } = useCurrency();
  const [store, setStore] = useState("all");
  const [level, setLevel] = useState<"all" | "alert">("all");
  const [open, setOpen] = useState<StockLine | null>(null);

  const stores = useMemo(() => {
    const m = new Map<string, { label: string; count: number }>();
    lines.forEach((l) => {
      const cur = m.get(l.storeId) ?? { label: l.storeDesignation, count: 0 };
      cur.count += 1;
      m.set(l.storeId, cur);
    });
    return [...m.entries()].map(([value, v]) => ({ value, label: v.label, count: v.count }));
  }, [lines]);

  const rows = useMemo(
    () =>
      lines
        .filter((l) => store === "all" || l.storeId === store)
        .map((l) => ({ line: l, level: stockLevel(l.qte, l.seuilCritique) }))
        .filter((r) => level === "all" || r.level !== "ok")
        // Ruptures et stocks faibles d'abord, puis par boutique et par article.
        .sort((a, b) => LEVEL[a.level].order - LEVEL[b.level].order || a.line.storeDesignation.localeCompare(b.line.storeDesignation) || a.line.designation.localeCompare(b.line.designation)),
    [lines, store, level]
  );
  const alerts = lines.filter((l) => (store === "all" || l.storeId === store) && stockLevel(l.qte, l.seuilCritique) !== "ok").length;
  const scoped = lines.filter((l) => store === "all" || l.storeId === store).length;

  return (
    <Panel index={index} title={title} subtitle={subtitle}>
      {lines.length === 0 ? (
        empty
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {showStore && stores.length > 1 ? (
              <Segmented value={store} onChange={setStore} options={[{ value: "all", label: "Toutes les boutiques", count: lines.length }, ...stores]} />
            ) : (
              <span />
            )}
            <Segmented
              value={level}
              onChange={(v) => setLevel(v as "all" | "alert")}
              options={[
                { value: "all", label: "Tous", count: scoped },
                { value: "alert", label: "À surveiller", count: alerts },
              ]}
            />
          </div>
          {rows.length === 0 ? (
            <Empty icon={<BoxCubeIcon />} title="Rien à surveiller" hint="Aucun article en rupture ou à stock faible avec ce filtre." action={<button type="button" onClick={() => setLevel("all")} className="text-sm text-brand-600 hover:underline dark:text-brand-300">Afficher tous les articles</button>} />
          ) : (
            <ul className={list.grid}>
              {rows.map(({ line, level: lv }) => (
                // focus-within / hover : le menu « ··· » ouvert passe au-dessus des cartes suivantes.
                <li key={`${line.storeId}-${line.productId}`} className={cx(list.card, "hover:z-20 focus-within:z-20")}>
                  <div className="flex items-start gap-3">
                    <LineThumb line={line} />
                    <div className="min-w-0 flex-1">
                      <button type="button" onClick={() => setOpen(line)} className={cx(list.title, list.stretched, "block w-full text-left")}>
                        {line.designation}
                      </button>
                      <p className={list.sub}>{[showStore ? line.storeDesignation : null, line.code].filter(Boolean).join(" · ")}</p>
                    </div>
                    <div className="relative z-10 -mr-1 -mt-1">
                      <ActionMenu
                        label={`Actions pour ${line.designation}`}
                        items={[
                          { label: "Voir la fiche", onClick: () => setOpen(line) },
                          { label: "Voir dans le catalogue", href: productHref?.(line), hidden: !productHref },
                        ]}
                      />
                    </div>
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-3">
                    <p className={list.amount}>
                      {line.qte.toLocaleString("fr-FR")} <span className="text-sm text-gray-500 dark:text-gray-400">{plural(line.qte, "unité", "unités")}</span>
                    </p>
                    <StatusPill tone={LEVEL[lv].tone}>{levelLabel(lv, line.qte)}</StatusPill>
                  </div>
                  <div className={cx(list.meta, "mt-2")}>
                    {hasPriceIn(line, preference) ? (
                      <span className="inline-flex flex-wrap items-baseline gap-1">
                        Valeur :{" "}
                        {lineValue(line, line.qte, preference).map((v, i) => (
                          <span key={v.currency}>
                            {i > 0 && " · "}
                            <Money amount={v.amount} currency={v.currency as "USD" | "CDF"} />
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span>{preference === "ALL" ? "Prix non renseigné" : `Pas de prix en ${preference}`}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <StockLineDrawer line={open} onClose={() => setOpen(null)} productHref={productHref} />
    </Panel>
  );
}
