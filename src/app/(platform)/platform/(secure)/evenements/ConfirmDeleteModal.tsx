"use client";

import { Drawer } from "@/components/ui/drawer";
import { TrashBinIcon } from "@/icons";

/**
 * Confirmation de suppression partagée par la liste et la fiche des événements.
 * Affichée dans le Drawer latéral (et non un modal centré), comme tous les formulaires de la console.
 */
export default function ConfirmDeleteModal({
  isOpen,
  title,
  description,
  error,
  loading,
  onCancel,
  onConfirm,
}: {
  isOpen: boolean;
  title: string;
  description: string;
  error?: string;
  loading: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Drawer isOpen={isOpen} onClose={onCancel} loading={loading} title={title}>
      <div className="flex items-start gap-4 rounded-2xl bg-error-50 p-4 dark:bg-error-500/10">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-error-500 dark:bg-white/10 [&_svg]:h-5 [&_svg]:w-5">
          <TrashBinIcon />
        </span>
        <p className="text-sm leading-relaxed text-error-700 dark:text-error-300">{description}</p>
      </div>
      {error && <p className="mt-4 text-sm text-error-500">{error}</p>}
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className="inline-flex h-11 items-center justify-center rounded-full bg-white px-5 text-sm text-gray-700 ring-1 ring-gray-200 transition hover:bg-gray-50 dark:bg-white/[0.05] dark:text-gray-200 dark:ring-white/10"
        >
          Annuler
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className="inline-flex h-11 items-center justify-center rounded-full bg-error-500 px-5 text-sm font-medium text-white transition hover:bg-error-600 disabled:opacity-50"
        >
          {loading ? "Suppression…" : "Supprimer définitivement"}
        </button>
      </div>
    </Drawer>
  );
}
