import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { EVENT_STATUS_LABELS, PACK_LABELS, eventLocationLabel, formatEventDate, formatEventTime } from "@/lib/events/constants";
import { getPublicEvents, type PublicEventRow } from "@/lib/events/data";
import ScrollRevealInit from "@/components/marketing/ScrollRevealInit";
import { ArrowRightIcon, CalenderIcon } from "@/icons";

// Page statique régénérée toutes les 5 minutes et à chaque modification d'un événement.
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Événements TEKA-Talk | ELMES-TEKA",
  description:
    "TEKA-Talk : des conférences de 90 minutes, en petit comité, pour les commerçants de Kinshasa. Sur invitation, places limitées.",
};

const STATUS_STYLE: Record<PublicEventRow["status"], { bg: string; fg: string }> = {
  DRAFT: { bg: "#F1F5F9", fg: "#475569" },
  OPEN: { bg: "rgba(34,197,94,0.12)", fg: "#15803D" },
  SCHEDULED: { bg: "rgba(57,136,255,0.12)", fg: "#124A99" },
  DONE: { bg: "#F1F5F9", fg: "#475569" },
  POSTPONED: { bg: "rgba(251,191,36,0.18)", fg: "#B45309" },
  CANCELLED: { bg: "rgba(239,68,68,0.12)", fg: "#B91C1C" },
};

/** Grille de cartes qui apparaissent l'une après l'autre au défilement. */
function EventGrid({ events }: { events: PublicEventRow[] }) {
  return (
    <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((event, index) => (
        <div key={event.id} className={`et-reveal et-delay-${(index % 3) + 1}`}>
          <EventCard event={event} />
        </div>
      ))}
    </div>
  );
}

function EventCard({ event }: { event: PublicEventRow }) {
  const style = STATUS_STYLE[event.status];
  return (
    <Link
      href={`/evenements/${event.slug}`}
      className="et-lift group flex h-full flex-col overflow-hidden rounded-2xl bg-white"
      style={{ border: "1px solid #E2E8F0" }}
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden" style={{ background: "#102B50" }}>
        {event.coverUrl ? (
          <Image src={event.coverUrl} alt={`Couverture de l’événement ${event.title}`} fill sizes="(min-width: 1024px) 380px, 100vw" className="et-zoom object-cover" />
        ) : (
          <div className="flex h-full items-end p-5">
            <span className="text-3xl font-bold tracking-tight text-white/90">{event.edition || "TEKA-Talk"}</span>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium" style={{ background: style.bg, color: style.fg }}>
            {event.status === "OPEN" && <span className="et-live-dot" aria-hidden />}
            {EVENT_STATUS_LABELS[event.status]}
          </span>
          <span className="rounded-full px-2.5 py-1 font-medium" style={{ background: "#F2F6FC", color: "#102B50" }}>
            Pack {PACK_LABELS[event.pack]}
          </span>
        </div>
        <h3 className="mt-3 text-lg font-semibold leading-snug" style={{ color: "#0F172A" }}>{event.title}</h3>
        {event.tagline && <p className="mt-1.5 text-sm leading-6" style={{ color: "#64748B" }}>{event.tagline}</p>}
        <p className="mt-4 flex items-center gap-2 text-sm" style={{ color: "#334155" }}>
          <CalenderIcon className="h-4 w-4 flex-shrink-0" />
          <span className="first-letter:uppercase">
            {formatEventDate(event.startsAt)} · {formatEventTime(event.startsAt)} · {eventLocationLabel(event)}
          </span>
        </p>
        <span className="mt-auto flex items-center gap-1.5 pt-5 text-sm font-semibold" style={{ color: "#15803D" }}>
          {event.status === "OPEN" ? "Demander mon invitation" : event.status === "DONE" ? "Voir les photos" : "Voir l'événement"}
          <ArrowRightIcon className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  );
}

export default async function EventsPage() {
  const { upcoming, past } = await getPublicEvents();

  return (
    <>
      <ScrollRevealInit />
      <section className="relative overflow-hidden pb-20 pt-32 lg:pb-28 lg:pt-44" style={{ background: "#102B50" }}>
        <Image src="/images/evenements/hero-teka-talk.webp" alt="Atelier TEKA-Talk : photographie de couverture" fill priority sizes="100vw" className="et-kenburns object-cover object-[70%_center]" />
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(90deg, rgba(16,43,80,0.96) 0%, rgba(16,43,80,0.88) 45%, rgba(16,43,80,0.35) 75%, rgba(16,43,80,0.15) 100%)" }}
        />
        <div className="relative mx-auto max-w-6xl px-6 lg:px-8">
          <p className="et-enter text-sm font-semibold uppercase tracking-[0.25em]" style={{ color: "#4ADE80" }}>TEKA-Talk</p>
          <h1 className="et-enter mt-4 max-w-3xl text-4xl font-bold leading-tight text-white lg:text-5xl" style={{ "--d": "0.1s" } as CSSProperties}>
            90 minutes pour voir clair dans votre commerce.
          </h1>
          <p className="et-enter mt-5 max-w-2xl text-lg leading-8" style={{ color: "rgba(255,255,255,0.72)", "--d": "0.25s" } as CSSProperties}>
            Des conférences courtes, en petit comité, pour les commerçants de Kinshasa : une histoire vraie, vos chiffres, des solutions
            concrètes. Sur invitation, places limitées.
          </p>
        </div>
      </section>

      <section className="py-16" style={{ background: "#FFFFFF" }}>
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <h2 className="et-reveal text-2xl font-bold" style={{ color: "#0F172A" }}>Prochains TEKA-Talk</h2>
          {upcoming.length === 0 ? (
            <p className="mt-6 rounded-2xl px-6 py-10 text-center" style={{ background: "#F8FAFC", color: "#64748B" }}>
              Aucun TEKA-Talk programmé pour le moment. Revenez bientôt.
            </p>
          ) : (
            <EventGrid events={upcoming} />
          )}
        </div>
      </section>

      <section className="py-16" style={{ background: "#F2F6FC" }}>
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <h2 className="et-reveal text-2xl font-bold" style={{ color: "#0F172A" }}>Comment ça marche</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              ["Demandez votre invitation", "Deux minutes en ligne : votre nom, votre WhatsApp, votre commune et votre activité."],
              ["Recevez-la sur WhatsApp", "Si votre profil correspond, vous recevez l'adresse exacte et votre QR code personnel."],
              ["Venez avec votre QR code", "Il est scanné à l'entrée. Les participants profitent d'une offre réservée à l'édition."],
            ].map(([title, text], index) => (
              <li key={title} className={`et-reveal et-delay-${index + 1} rounded-2xl bg-white p-6`} style={{ border: "1px solid #E2E8F0" }}>
                <span className="text-sm font-bold" style={{ color: "#15803D" }}>0{index + 1}</span>
                <h3 className="mt-2 font-semibold" style={{ color: "#0F172A" }}>{title}</h3>
                <p className="mt-2 text-sm leading-6" style={{ color: "#64748B" }}>{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {past.length > 0 && (
        <section className="py-16" style={{ background: "#FFFFFF" }}>
          <div className="mx-auto max-w-6xl px-6 lg:px-8">
            <h2 className="et-reveal text-2xl font-bold" style={{ color: "#0F172A" }}>Éditions passées</h2>
            <EventGrid events={past} />
          </div>
        </section>
      )}
    </>
  );
}
