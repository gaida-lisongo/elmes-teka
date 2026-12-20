import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PlaceChoiceForm from "@/components/events/PlaceChoiceForm";
import { PLACE_LABELS, elmesWhatsapp, eventLocationLabel, formatEventDate, formatEventTime } from "@/lib/events/constants";
import { getPublicEvent } from "@/lib/events/data";
import { PLACES, type Place } from "@/lib/events/enums";

// Lien des fiches du catalogue WhatsApp : rendu à la requête, jamais indexé.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Choisir ma place | TEKA-Talk ELMES-TEKA", robots: { index: false, follow: false } };

export default async function PlacePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; place: string }>;
  searchParams: Promise<{ tel?: string | string[] }>;
}) {
  const [{ slug, place: rawPlace }, { tel }] = await Promise.all([params, searchParams]);
  const place = rawPlace.toUpperCase() as Place;
  if (!PLACES.includes(place)) notFound();
  const event = await getPublicEvent(slug);
  if (!event) notFound();
  const open = event.status === "OPEN" || event.status === "SCHEDULED";

  return (
    <section className="min-h-[80vh] px-6 pb-20 pt-32" style={{ background: "#F2F6FC" }}>
      <div className="mx-auto max-w-md overflow-hidden rounded-3xl bg-white shadow-sm" style={{ border: "1px solid #E2E8F0" }}>
        <div className="px-7 py-6" style={{ background: "#102B50" }}>
          <p className="text-sm font-semibold uppercase tracking-[0.25em]" style={{ color: "#4ADE80" }}>Place {PLACE_LABELS[place]} · gratuite</p>
          <h1 className="mt-2 text-2xl font-bold leading-tight text-white">{event.title}</h1>
          <p className="mt-1 text-sm first-letter:uppercase" style={{ color: "rgba(255,255,255,0.7)" }}>
            {formatEventDate(event.startsAt)} à {formatEventTime(event.startsAt)}, {eventLocationLabel(event)}
          </p>
        </div>
        <div className="px-7 py-6">
          {open ? (
            <PlaceChoiceForm slug={event.slug} title={event.title} whatsapp={elmesWhatsapp()} place={place} initialPhone={typeof tel === "string" ? tel : ""} />
          ) : (
            <p className="text-sm" style={{ color: "#334155" }}>Les invitations sont fermées pour cet atelier.</p>
          )}
          <Link href={`/evenements/${event.slug}`} className="mt-6 flex min-h-11 items-center justify-center text-center text-sm font-medium" style={{ color: "#1D4ED8" }}>
            Voir l&apos;atelier
          </Link>
        </div>
      </div>
    </section>
  );
}
