import { listPartners } from "@/actions/partners.actions";
import PartnersClient from "./PartnersClient";

export const dynamic = "force-dynamic";

export default async function PartnersPage() {
  const partners = await listPartners();
  return <PartnersClient partners={partners} />;
}
