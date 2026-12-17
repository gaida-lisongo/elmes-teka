import Link from "next/link";
import { notFound } from "next/navigation";

import { requirePlatformAdmin } from "@/lib/auth/platform-admin";
import { getTenantDetail } from "@/lib/platform/tenant-detail";
import TenantDetailClient from "./TenantDetailClient";

export const dynamic = "force-dynamic";

export default async function TenantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePlatformAdmin();
  const { id } = await params;
  const tenant = await getTenantDetail(id);
  if (!tenant) notFound();

  return (
    <div className="space-y-6">
      <nav aria-label="Fil d'Ariane" className="text-sm text-gray-500 dark:text-gray-400">
        <Link href="/platform/tenants" className="hover:underline">Comptes</Link>
        <span className="mx-2">/</span>
        <span className="text-gray-800 dark:text-white/90">{tenant.designation}</span>
      </nav>
      <TenantDetailClient tenant={tenant} />
    </div>
  );
}
