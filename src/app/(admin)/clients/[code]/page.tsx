import { redirect } from "next/navigation";

/** Ancienne adresse d'une promotion (/clients/CODE) : conservée pour ne casser aucun lien, renvoie vers /clients/promotions/CODE. */
export default async function LegacyPromotionPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ code }, query] = await Promise.all([params, searchParams]);
  const qs = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (typeof v === "string") qs.set(k, v);
  });
  redirect(`/clients/promotions/${code}${qs.size ? `?${qs.toString()}` : ""}`);
}
