import Link from "next/link";

export default function TenantNotFound() {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center dark:border-gray-800 dark:bg-white/[0.03]">
      <h1 className="text-lg font-semibold text-gray-800 dark:text-white/90">Compte introuvable</h1>
      <p className="mt-1 text-sm text-gray-500">Ce compte n&apos;existe pas ou a été supprimé.</p>
      <Link href="/platform/tenants" className="mt-4 inline-block text-sm font-medium text-brand-600 hover:underline">Retour à la liste des comptes</Link>
    </div>
  );
}
