export default function Loading() {
  return (
    <div className="space-y-6" role="status" aria-label="Chargement du compte">
      <div className="h-24 animate-pulse rounded-2xl bg-gray-200 dark:bg-gray-800" />
      <div className="h-10 w-2/3 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
      <div className="h-64 animate-pulse rounded-2xl bg-gray-200 dark:bg-gray-800" />
    </div>
  );
}
