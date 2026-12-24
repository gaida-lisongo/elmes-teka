import type { Metadata } from "next";
import Liste from "@/components/site/webinaires/Liste";
import { SEO } from "@/content/site/commun";
import { getPublicEvents } from "@/lib/events/data";
import "@/components/site/webinaires/webinaires.css";

// Page statique régénérée toutes les 5 minutes et à chaque modification d'un événement.
export const revalidate = 300;

export const metadata: Metadata = SEO.webinaires;

export default async function EventsPage() {
  return <Liste {...await getPublicEvents()} />;
}
