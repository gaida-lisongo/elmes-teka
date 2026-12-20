import { ProgressBar } from "@/components/ui/spinner/Spinner";

/** Affiché par les fichiers loading.tsx pendant le chargement d'une page. */
export default function PageLoader({ label = "Chargement…" }: { label?: string }) {
  return (
    <>
      <ProgressBar className="fixed left-0 top-0 z-[100000]" />
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3" role="status">
        <div className="flex items-center gap-2" aria-hidden="true">
          <span className="brand-dot h-2.5 w-2.5 rounded-full bg-brand-500" />
          <span className="brand-dot h-2.5 w-2.5 rounded-full bg-brand-500" />
          <span className="brand-dot h-2.5 w-2.5 rounded-full bg-brand-500" />
        </div>
        <span className="text-sm text-gray-500 dark:text-gray-400">{label}</span>
      </div>
    </>
  );
}
