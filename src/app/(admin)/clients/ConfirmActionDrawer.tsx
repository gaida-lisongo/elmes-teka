"use client";

import type { ReactNode } from "react";
import { Drawer } from "@/components/ui/drawer";
import { pillButton, cx } from "@/components/console/ui";
import { TrashBinIcon } from "@/icons";

/**
 * Confirmation d'une action irréversible (archiver une promotion, retirer ses associations…),
 * dans le Drawer latéral plutôt qu'un `confirm()` du navigateur ou un modal centré.
 * Variante locale du motif `evenements/ConfirmDeleteModal.tsx` (libellé du bouton configurable).
 */
export default function ConfirmActionDrawer({
  isOpen,
  title,
  description,
  confirmLabel,
  pendingLabel = "En cours…",
  error,
  loading,
  icon = <TrashBinIcon />,
  onCancel,
  onConfirm,
}: {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  pendingLabel?: string;
  error?: string;
  loading: boolean;
  icon?: ReactNode;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Drawer isOpen={isOpen} onClose={onCancel} loading={loading} title={title}>
      <div className="flex items-start gap-4 rounded-2xl bg-error-50 p-4 dark:bg-error-500/10">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-error-500 dark:bg-white/10 [&_svg]:h-5 [&_svg]:w-5">{icon}</span>
        <p className="text-sm leading-relaxed text-error-700 dark:text-error-300">{description}</p>
      </div>
      {error && (
        <p role="alert" className="mt-4 text-sm text-error-500">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} disabled={loading} className={cx(pillButton.ghost, "justify-center")}>
          Annuler
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className="inline-flex h-11 items-center justify-center rounded-full bg-error-500 px-5 text-sm font-medium text-white transition hover:bg-error-600 disabled:opacity-50"
        >
          {loading ? pendingLabel : confirmLabel}
        </button>
      </div>
    </Drawer>
  );
}
