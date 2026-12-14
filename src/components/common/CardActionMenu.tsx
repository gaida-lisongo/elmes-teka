"use client";

import React, { useState } from "react";

import { Dropdown } from "@/components/ui/dropdown/Dropdown";
import { DropdownItem } from "@/components/ui/dropdown/DropdownItem";
import { MoreDotIcon } from "@/icons";

export interface CardActionMenuItem {
  label: string;
  onClick: () => void;
  /** Action irréversible ou à risque : texte rouge. */
  danger?: boolean;
  disabled?: boolean;
}

interface CardActionMenuProps {
  /** Nom accessible du bouton, par exemple « Plus d'actions pour Rame de papier ». */
  label: string;
  items: CardActionMenuItem[];
}

/** Menu « Plus » d'une carte : bouton de 44 px et actions secondaires (Dropdown TailAdmin). */
export default function CardActionMenu({ label, items }: CardActionMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        className="dropdown-toggle inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-gray-300 px-3 text-body font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.05]"
      >
        <MoreDotIcon className="h-5 w-5" aria-hidden="true" />
        <span>Plus</span>
      </button>
      <Dropdown
        isOpen={open}
        onClose={() => setOpen(false)}
        className="w-56 p-2"
      >
        <ul role="menu" className="flex flex-col">
          {items.map((item) => (
            <li key={item.label} role="none">
              <DropdownItem
                onItemClick={() => setOpen(false)}
                onClick={item.disabled ? undefined : item.onClick}
                baseClassName={`flex min-h-11 w-full items-center rounded-lg px-3 py-2 text-left text-body ${
                  item.disabled
                    ? "cursor-not-allowed text-gray-400"
                    : item.danger
                      ? "text-error-600 hover:bg-error-50 dark:text-error-500 dark:hover:bg-error-500/10"
                      : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"
                }`}
              >
                {item.label}
              </DropdownItem>
            </li>
          ))}
        </ul>
      </Dropdown>
    </div>
  );
}
