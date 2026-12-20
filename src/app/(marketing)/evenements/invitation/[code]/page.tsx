import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import InvitationActions from "@/components/events/InvitationActions";
import { getPlatformAdmin } from "@/lib/auth/platform-admin";
import { PACK_LABELS, PLACE_LABELS, REQUEST_STATUS_LABELS, formatEventDate, formatEventTime } from "@/lib/events/constants";
import { getInvitation } from "@/lib/events/data";
import { invitationPath, invitationQrSvg } from "@/lib/events/invitation";
import { appOrigin } from "@/lib/utils/app-url";

// Page personnelle (nom, adresse, QR code) : toujours rendue à la requête, jamais mise en cache.
export const dynamic = "force-dynamic";

// Page personnelle : jamais indexée.
export const metadata: Metadata = { title: "Votre invitation TEKA-Talk | ELMES-TEKA", robots: { index: false, follow: false } };

export default async function InvitationPage({ params }: { params: Promise<{ code: string }> }) {
  const [invitation, admin] = await Promise.all([getInvitation((await params).code), getPlatformAdmin()]);
  if (!invitation) notFound();

  const { event } = invitation;
  const qr = await invitationQrSvg(`${await appOrigin()}${invitationPath(invitation.code)}`);
  const active = event.status === "OPEN" || event.status === "SCHEDULED";
  const attended = invitation.status === "ATTENDED" || invitation.status === "CUSTOMER";
  const signupHref = event.promoCode ? `/signup?plan=${event.pack}&code=${encodeURIComponent(event.promoCode)}` : `/signup?plan=${event.pack}`;

  return (
    <section className="min-h-[80vh] px-6 pb-20 pt-32" style={{ background: "#F2F6FC" }}>
      <div className="mx-auto max-w-md overflow-hidden rounded-3xl bg-white shadow-sm" style={{ border: "1px solid #E2E8F0" }}>
        <div className="px-7 py-6" style={{ background: "#102B50" }}>
          <p className="text-sm font-semibold uppercase tracking-[0.25em]" style={{ color: "#4ADE80" }}>Invitation personnelle</p>
          <h1 className="mt-2 text-2xl font-bold leading-tight text-white">{event.title}</h1>
          <p className="mt-1 text-sm" style={{ color: "rgba(255,255,255,0.7)" }}>TEKA-Talk · {invitation.fullName}</p>
        </div>

        <div className="space-y-6 px-7 py-6">
          {!active ? (
            <div className="rounded-xl px-4 py-3 text-sm" style={{ background: event.status === "CANCELLED" ? "#FEF2F2" : "#FFFBEB", color: "#334155" }}>
              <p className="font-semibold">
                {event.status === "CANCELLED" ? "Événement annulé" : event.status === "POSTPONED" ? "Événement reporté" : "Événement terminé"}
              </p>
              {event.statusMessage && <p className="mt-1">{event.statusMessage}</p>}
            </div>
          ) : (
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-sm uppercase tracking-wider" style={{ color: "#64748B" }}>Quand</dt>
                <dd className="mt-0.5 font-medium first-letter:uppercase" style={{ color: "#0F172A" }}>
                  {formatEventDate(event.startsAt)} à {formatEventTime(event.startsAt)}
                </dd>
              </div>
              <div>
                <dt className="text-sm uppercase tracking-wider" style={{ color: "#64748B" }}>Où</dt>
                <dd className="mt-0.5 font-medium" style={{ color: "#0F172A" }}>
                  {event.format === "WEBINAIRE" ? (
                    event.meetingUrl ? (
                      <a href={event.meetingUrl} target="_blank" rel="noopener noreferrer" className="break-all underline" style={{ color: "#124A99" }}>
                        Rejoindre le webinaire
                      </a>
                    ) : (
                      "En ligne : le lien vous sera envoyé avant le début."
                    )
                  ) : (
                    [event.venueName, event.venueAddress, event.commune, event.province !== "Kinshasa" ? event.province : ""].filter(Boolean).join(", ")
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-sm uppercase tracking-wider" style={{ color: "#64748B" }}>Statut</dt>
                <dd className="mt-0.5 font-medium" style={{ color: "#0F172A" }}>{REQUEST_STATUS_LABELS[invitation.status]}</dd>
              </div>
              {invitation.place && (
                <div>
                  <dt className="text-sm uppercase tracking-wider" style={{ color: "#64748B" }}>Place</dt>
                  <dd className="mt-0.5 font-medium" style={{ color: "#0F172A" }}>{PLACE_LABELS[invitation.place]}</dd>
                </div>
              )}
            </dl>
          )}

          {active && (
            <div className="text-center">
              {/* SVG généré côté serveur par la librairie qrcode à partir de l'URL de cette page. */}
              <div className="mx-auto w-56" dangerouslySetInnerHTML={{ __html: qr }} />
              <p className="mt-3 font-mono text-lg font-semibold tracking-widest" style={{ color: "#102B50" }}>{invitation.code}</p>
              <p className="mt-1 text-sm" style={{ color: "#64748B" }}>Présentez ce QR code à l&apos;entrée. Invitation nominative.</p>
            </div>
          )}

          {active && <InvitationActions code={invitation.code} canConfirm={invitation.status === "INVITED"} isAdmin={Boolean(admin)} />}

          {attended && (
            <div className="rounded-xl px-4 py-4 text-sm" style={{ background: "rgba(34,197,94,0.1)", color: "#14532D" }}>
              <p className="font-semibold">Merci d&apos;être venu(e).</p>
              <p className="mt-1">
                Offre réservée aux participants sur le pack {PACK_LABELS[event.pack]}
                {event.promoCode ? <> avec le code <span className="font-mono font-semibold">{event.promoCode}</span></> : null}.
              </p>
              <Link href={signupHref} className="mt-3 inline-flex min-h-11 items-center rounded-lg px-4 py-2 font-semibold text-white" style={{ background: "#15803D" }}>
                Créer mon compte
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
