import { notFound } from "next/navigation";
import { elmesWhatsapp } from "@/lib/events/constants";
import { getAdminEvent } from "@/lib/events/data";
import EventDetailClient from "./EventDetailClient";

export const dynamic = "force-dynamic";

export default async function PlatformEventPage({ params }: { params: Promise<{ id: string }> }) {
  const data = await getAdminEvent((await params).id);
  if (!data) notFound();
  return <EventDetailClient event={data.event} requests={data.requests} hasWhatsapp={Boolean(elmesWhatsapp())} />;
}
