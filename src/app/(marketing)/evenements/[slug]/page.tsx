import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Fiche from "@/components/site/webinaires/Fiche";
import { getPublicEvent, getPublicEvents } from "@/lib/events/data";
import "@/components/site/webinaires/webinaires.css";

// Fiches statiques régénérées toutes les 5 minutes et à chaque modification de l'événement.
// Un événement publié après le build est rendu à sa première visite puis mis en cache.
export const revalidate = 300;

export async function generateStaticParams() {
  const { upcoming, past } = await getPublicEvents();
  return [...upcoming, ...past].map((event) => ({ slug: event.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const event = await getPublicEvent((await params).slug);
  if (!event) return {};
  return {
    title: `${event.title} | TEKA-Talk ELMES-TEKA`,
    description: event.tagline || event.summary,
    openGraph: { title: event.title, description: event.tagline || event.summary, images: event.coverUrl ? [event.coverUrl] : undefined },
  };
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const event = await getPublicEvent((await params).slug);
  if (!event) notFound();
  return <Fiche event={event} />;
}
