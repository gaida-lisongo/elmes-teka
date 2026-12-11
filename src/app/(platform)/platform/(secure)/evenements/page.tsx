import { getAdminEvents } from "@/lib/events/data";
import EventsClient from "./EventsClient";

export const dynamic = "force-dynamic";

export default async function PlatformEventsPage() {
  const events = await getAdminEvents();
  return <EventsClient events={events} />;
}
