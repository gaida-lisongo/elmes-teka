import { listTicketsForAdmin } from "@/actions/tickets.actions";
import TicketsClient from "./TicketsClient";

export const dynamic = "force-dynamic";

export default async function PlatformTicketsPage() {
  const res = await listTicketsForAdmin();
  const tickets = res.success ? res.data.tickets : [];
  const counts = res.success ? res.data.counts : { OUVERT: 0, REPONDU: 0, FERME: 0 };

  return <TicketsClient initialTickets={tickets} initialCounts={counts} />;
}
