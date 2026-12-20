"use client";

import { useState } from "react";
import Link from "next/link";
import { Dropdown } from "@/components/ui/dropdown/Dropdown";
import { HorizontaLDots } from "@/icons";
import { cx } from "@/components/platform/ui";

export interface ActionItem {
  label: string;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
  disabled?: boolean;
  title?: string;
  /** Masque l'action (ex. non applicable à cet état). */
  hidden?: boolean;
}

/**
 * Menu « ··· » d'une carte de liste : remplace la rangée de boutons en bout de ligne.
 * À poser dans le coin haut droit d'une carte (classe `relative z-10` si la carte est cliquable).
 */
export default function ActionMenu({ label, items, align = "right" }: { label: string; items: ActionItem[]; align?: "right" | "left" }) {
  const [open, setOpen] = useState(false);
  const visible = items.filter((i) => !i.hidden);
  if (visible.length === 0) return null;
  const itemCls = (i: ActionItem) =>
    cx(
      "block w-full rounded-xl px-3 py-2 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-40",
      i.danger ? "text-error-600 hover:bg-error-50 dark:text-error-400 dark:hover:bg-error-500/10" : "text-gray-700 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-white/[0.05]"
    );

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        className="dropdown-toggle flex h-9 w-9 items-center justify-center rounded-full text-gray-500 transition hover:bg-white hover:text-gray-800 dark:hover:bg-white/[0.08] dark:hover:text-white"
      >
        <HorizontaLDots className="h-5 w-5" />
      </button>
      <Dropdown isOpen={open} onClose={() => setOpen(false)} className={cx("w-56 rounded-2xl p-1.5", align === "left" && "left-0 right-auto")}>
        {visible.map((i) =>
          i.href ? (
            <Link key={i.label} href={i.href} className={itemCls(i)} onClick={() => setOpen(false)}>
              {i.label}
            </Link>
          ) : (
            <button
              key={i.label}
              type="button"
              disabled={i.disabled}
              title={i.title}
              onClick={() => {
                setOpen(false);
                i.onClick?.();
              }}
              className={itemCls(i)}
            >
              {i.label}
            </button>
          )
        )}
      </Dropdown>
    </div>
  );
}
