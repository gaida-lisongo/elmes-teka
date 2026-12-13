import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import InvitationRequestForm from "@/components/events/InvitationRequestForm";
import InvitationStickyCta from "@/components/events/InvitationStickyCta";
import ScrollRevealInit from "@/components/marketing/ScrollRevealInit";
import { EVENT_STATUS_LABELS, PACK_LABELS, elmesWhatsapp, formatEventDate, formatEventTime } from "@/lib/events/constants";
import { getPublicEvent, getPublicEvents } from "@/lib/events/data";
import { ArrowRightIcon, CheckCircleIcon, ChevronDownIcon } from "@/icons";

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

const heading = "text-xl font-bold";
const ink = { color: "#0F172A" };
const muted = { color: "#475569" };
/** Décalage d'entrée (classe et-enter) ou d'apparition au défilement (et-reveal). */
const enterAt = (seconds: number): CSSProperties => ({ "--d": `${seconds}s` }) as CSSProperties;
const revealAt = (index: number): CSSProperties => ({ transitionDelay: `${Math.min(index, 6) * 70}ms` });

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const event = await getPublicEvent((await params).slug);
  if (!event) notFound();

  const paragraphs = event.story.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  // Extrait : début du premier paragraphe ; le visiteur ouvre l'histoire complète s'il le souhaite.
  const excerpt = paragraphs[0] && paragraphs[0].length > 240 ? `${paragraphs[0].slice(0, 240).replace(/\s+\S*$/, "")}…` : paragraphs[0] ?? "";
  const storyHasMore = paragraphs.length > 1 || excerpt !== paragraphs[0];
  const ended = event.status === "DONE";
  const disrupted = event.status === "POSTPONED" || event.status === "CANCELLED";
  const hours = Math.floor(event.durationMinutes / 60);
  const minutes = event.durationMinutes % 60;
  const duration = `${hours ? `${hours} h` : ""}${minutes ? ` ${minutes} min` : ""}`.trim();
  const open = event.status === "OPEN";
  const hasThanks = event.thanks.text || event.thanks.speakers.length || event.thanks.partners.length;

  return (
    <>
      <ScrollRevealInit />
      <section id="event-hero" className="relative overflow-hidden pb-10 pt-28 lg:pb-16 lg:pt-40" style={{ background: "#102B50" }}>
        {event.coverUrl && (
          <>
            <Image src={event.coverUrl} alt="" fill priority sizes="100vw" className="et-kenburns object-cover object-[70%_center]" />
            <div
              className="absolute inset-0"
              style={{ background: "linear-gradient(90deg, rgba(16,43,80,0.96) 0%, rgba(16,43,80,0.88) 45%, rgba(16,43,80,0.45) 75%, rgba(16,43,80,0.25) 100%)" }}
            />
          </>
        )}
        <div className="relative mx-auto max-w-6xl px-6 lg:px-8">
          <nav className="et-enter text-sm" style={{ color: "rgba(255,255,255,0.55)" }} aria-label="Fil d'Ariane">
            <Link href="/evenements" className="hover:text-white">Événements</Link>
            <span className="mx-2">›</span>
            <span>{event.edition || "TEKA-Talk"}</span>
          </nav>
          <p className="et-enter mt-6 text-xs font-semibold uppercase tracking-[0.25em]" style={{ color: "#4ADE80", ...enterAt(0.08) }}>
            {open && <span className="et-live-dot mr-2 inline-block -translate-y-px align-middle" aria-hidden />}
            TEKA-Talk · Pack {PACK_LABELS[event.pack]} · {EVENT_STATUS_LABELS[event.status]}
          </p>
          <h1 style={enterAt(0.16)} className="et-enter mt-3 max-w-3xl text-[1.75rem] font-bold leading-tight text-white sm:text-3xl lg:text-5xl">{event.title}</h1>
          {event.tagline && <p className="et-enter mt-4 max-w-2xl text-base italic sm:text-lg" style={{ color: "rgba(255,255,255,0.8)", ...enterAt(0.26) }}>{event.tagline}</p>}
          {open && (
            <div className="et-enter mt-7 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4" style={enterAt(0.36)}>
              <a
                href="#invitation"
                className="et-cta-glow group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-6 text-base font-semibold text-white transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.98]"
                style={{ background: "#22C55E" }}
              >
                Demander mon invitation
                <ArrowRightIcon className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </a>
              <span className="text-center text-sm sm:text-left" style={{ color: "rgba(255,255,255,0.75)" }}>
                Entrée gratuite · {event.seats} places · réponse sur WhatsApp
              </span>
            </div>
          )}
          <dl className="mt-8 grid max-w-4xl grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            {[
              ["Date", formatEventDate(event.startsAt)],
              ["Heure", `${formatEventTime(event.startsAt)} · ${duration}`],
              ["Lieu", `${event.commune}, adresse envoyée aux invités`],
              ["Places", `${event.seats}, sur invitation`],
            ].map(([label, value], index) => (
              <div key={label} className="et-enter rounded-xl px-3 py-2.5 sm:px-4 sm:py-3" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", ...enterAt(0.46 + index * 0.08) }}>
                <dt className="text-xs uppercase tracking-wider" style={{ color: "#4ADE80" }}>{label}</dt>
                <dd className="mt-1 text-[13px] font-medium leading-snug text-white first-letter:uppercase sm:text-sm">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {disrupted && (
        <div className="px-6 py-5" style={{ background: event.status === "CANCELLED" ? "#FEF2F2" : "#FFFBEB" }}>
          <div className="mx-auto max-w-6xl lg:px-2">
            <p className="font-semibold" style={{ color: event.status === "CANCELLED" ? "#B91C1C" : "#B45309" }}>
              {event.status === "CANCELLED" ? "Cet événement est annulé." : "Cet événement est reporté."}
            </p>
            {event.statusMessage && <p className="mt-1 text-sm" style={muted}>{event.statusMessage}</p>}
          </div>
        </div>
      )}

      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-14 lg:grid-cols-[1fr_380px] lg:px-8">
        <article className="min-w-0 space-y-12">
          {(event.summary || paragraphs.length > 0) && (
            <section className="et-reveal">
              {event.summary && <p className="text-lg font-medium leading-8" style={ink}>{event.summary}</p>}
              {paragraphs.length > 0 && (
                <details className="group mt-6 rounded-2xl p-6" style={{ background: "#F2F6FC" }}>
                  <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                    <span className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: "#124A99" }}>L&apos;histoire</span>
                    <p className="mt-3 text-base leading-7 group-open:hidden" style={muted}>{excerpt}</p>
                    {storyHasMore && (
                      <span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold" style={{ color: "#124A99" }}>
                        <span className="group-open:hidden">Lire l&apos;histoire complète</span>
                        <span className="hidden group-open:inline">Réduire</span>
                        <ChevronDownIcon className="h-4 w-4 transition-transform group-open:rotate-180" />
                      </span>
                    )}
                  </summary>
                  <div className="mt-3 space-y-4 text-base leading-7" style={muted}>
                    {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
                  </div>
                </details>
              )}
            </section>
          )}

          {event.highlights.length > 0 && (
            <section className="et-reveal">
              <h2 className={heading} style={ink}>Ce que vous allez vivre</h2>
              <ul className="mt-5 space-y-3">
                {event.highlights.map((item, index) => (
                  <li key={item} className="et-reveal flex gap-3 text-base leading-7" style={{ ...muted, ...revealAt(index) }}>
                    <span className="mt-1 h-5 w-5 flex-shrink-0" style={{ color: "#22C55E" }}><CheckCircleIcon /></span>
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {event.programme.length > 0 && (
            <section className="et-reveal">
              <h2 className={heading} style={ink}>Programme</h2>
              <ol className="mt-5 divide-y rounded-2xl" style={{ border: "1px solid #E2E8F0", borderColor: "#E2E8F0" }}>
                {event.programme.map((item, i) => (
                  <li key={i} className="et-reveal flex gap-5 px-5 py-4 text-sm transition-colors hover:bg-[#F8FAFC]" style={revealAt(i)}>
                    <span className="w-20 flex-shrink-0 font-mono font-semibold" style={{ color: "#124A99" }}>{item.time}</span>
                    <span style={muted}>{item.label}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {event.criteria.length > 0 && (
            <section className="et-reveal">
              <h2 className={heading} style={ink}>Pour qui ?</h2>
              <ul className="mt-5 list-disc space-y-2 pl-5 text-base leading-7" style={muted}>
                {event.criteria.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </section>
          )}

          {ended && event.gallery.length > 0 && (
            <section>
              <h2 className={heading} style={ink}>Galerie</h2>
              <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3">
                {event.gallery.map((photo, i) => (
                  <figure key={photo.url} className={i === 0 ? "col-span-2 md:row-span-2" : ""}>
                    <a href={photo.url} target="_blank" rel="noopener noreferrer" className="relative block aspect-[4/3] overflow-hidden rounded-xl">
                      <Image src={photo.url} alt={photo.caption || `Photo ${i + 1}`} fill sizes="(min-width: 768px) 33vw, 50vw" className="object-cover transition-transform hover:scale-[1.02]" />
                    </a>
                    {photo.caption && <figcaption className="mt-1.5 text-xs" style={{ color: "#64748B" }}>{photo.caption}</figcaption>}
                  </figure>
                ))}
              </div>
            </section>
          )}

          {ended && hasThanks ? (
            <section className="rounded-2xl p-8" style={{ background: "#F2F6FC" }}>
              <h2 className={heading} style={ink}>Remerciements</h2>
              {event.thanks.text && (
                <div className="mt-4 space-y-3 text-base leading-7" style={muted}>
                  {event.thanks.text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}
                </div>
              )}
              {event.thanks.speakers.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: "#64748B" }}>Intervenants</h3>
                  <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                    {event.thanks.speakers.map((s) => (
                      <li key={s.name} className="rounded-xl bg-white px-4 py-3" style={{ border: "1px solid #E2E8F0" }}>
                        <p className="font-semibold" style={ink}>{s.name}</p>
                        {s.role && <p className="text-sm" style={{ color: "#64748B" }}>{s.role}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {event.thanks.partners.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: "#64748B" }}>Partenaires</h3>
                  <ul className="mt-3 flex flex-wrap items-center gap-4">
                    {event.thanks.partners.map((p) => {
                      const content = p.logoUrl ? (
                        <Image src={p.logoUrl} alt={p.name} width={120} height={48} className="h-12 w-auto object-contain" />
                      ) : (
                        <span className="font-semibold" style={ink}>{p.name}</span>
                      );
                      return (
                        <li key={p.name} className="rounded-xl bg-white px-4 py-3" style={{ border: "1px solid #E2E8F0" }}>
                          {p.url ? <a href={p.url} target="_blank" rel="noopener noreferrer">{content}</a> : content}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>
          ) : null}
        </article>

        <aside>
          <div id="invitation" className="sticky top-28 scroll-mt-24 rounded-2xl bg-white p-6 shadow-sm" style={{ border: "1px solid #E2E8F0" }}>
            {open ? (
              <>
                <h2 className="text-lg font-semibold" style={ink}>Demander mon invitation</h2>
                <p className="mb-5 mt-1 text-sm" style={{ color: "#64748B" }}>Gratuit · {event.seats} places · réponse sur WhatsApp</p>
                <InvitationRequestForm slug={event.slug} title={event.title} whatsapp={elmesWhatsapp()} />
              </>
            ) : (
              <>
                <h2 className="text-lg font-semibold" style={ink}>
                  {ended ? "Cette édition est terminée" : disrupted ? EVENT_STATUS_LABELS[event.status] : "Les demandes sont closes"}
                </h2>
                <p className="mt-2 text-sm leading-6" style={{ color: "#64748B" }}>
                  {ended
                    ? "Merci à toutes et à tous. Découvrez les prochains TEKA-Talk."
                    : "Les invitations ont été envoyées. Consultez les prochains TEKA-Talk."}
                </p>
                <Link href="/evenements" className="mt-5 inline-flex rounded-lg px-5 py-3 text-sm font-semibold text-white" style={{ background: "#102B50" }}>
                  Voir les événements
                </Link>
              </>
            )}
          </div>
        </aside>
      </div>
      {open && <InvitationStickyCta seats={event.seats} />}
    </>
  );
}
