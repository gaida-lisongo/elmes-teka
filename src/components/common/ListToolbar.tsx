"use client";

import React from "react";

import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Select from "@/components/form/Select";
import { PlusIcon } from "@/icons";

interface ListToolbarProps {
  /** Préfixe des identifiants, unique par page (« articles », « agents »…). */
  idPrefix: string;
  searchLabel: string;
  searchPlaceholder: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  onSearch: () => void;
  statusLabel: string;
  statusValue: string;
  statusOptions: Array<{ value: string; label: string }>;
  onStatusChange: (value: string) => void;
  actionLabel: string;
  onAction: () => void;
}

/**
 * Barre d'outils des listes : recherche et filtre empilés sous 640 px,
 * bouton d'ajout à droite sur écran large. Champs de 44 px, libellés associés.
 */
export default function ListToolbar({
  idPrefix,
  searchLabel,
  searchPlaceholder,
  searchValue,
  onSearchChange,
  onSearch,
  statusLabel,
  statusValue,
  statusOptions,
  onStatusChange,
  actionLabel,
  onAction,
}: ListToolbarProps) {
  const searchId = `${idPrefix}-recherche`;
  const statusId = `${idPrefix}-statut`;

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end">
        <div className="w-full sm:max-w-xs">
          <Label htmlFor={searchId} className="sr-only">
            {searchLabel}
          </Label>
          <Input
            id={searchId}
            placeholder={searchPlaceholder}
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onSearch()}
          />
        </div>
        <div className="w-full sm:w-56">
          <Label htmlFor={statusId} className="sr-only">
            {statusLabel}
          </Label>
          <Select
            id={statusId}
            options={statusOptions.map((o) => ({
              value: o.value === "" ? "all" : o.value,
              label: o.label,
            }))}
            defaultValue={statusValue === "" ? "all" : statusValue}
            onChange={(v) => onStatusChange(v === "all" ? "" : v)}
          />
        </div>
      </div>
      <button
        type="button"
        onClick={onAction}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-500 px-5 py-3 text-body font-medium text-white shadow-theme-xs hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 sm:w-auto"
      >
        <PlusIcon aria-hidden="true" /> {actionLabel}
      </button>
    </div>
  );
}
