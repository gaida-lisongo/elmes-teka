"use client";

import { Modal } from "@/components/ui/modal";

/** Confirmation de suppression partagée par la liste et la fiche des événements (même rendu que les autres suppressions). */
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
    <Modal loading={loading} isOpen={isOpen} onClose={onCancel} className="max-w-md">
      <div className="p-6 text-center">
        <h3 className="mb-2 text-lg font-semibold text-gray-800 dark:text-white/90">{title}</h3>
        <p className="mb-6 text-sm text-gray-500 dark:text-gray-400">{description}</p>
        {error && <p className="mb-4 text-sm text-error-500">{error}</p>}
        <div className="flex justify-center gap-3">
          <button
            onClick={onCancel}
            disabled={loading}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
          >
            Annuler
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="rounded-lg bg-error-500 px-4 py-2 text-sm font-medium text-white hover:bg-error-600 disabled:opacity-50"
          >
            {loading ? "Suppression..." : "Supprimer"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
