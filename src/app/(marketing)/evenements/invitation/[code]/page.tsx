import type { Metadata } from "next";
import { notFound } from "next/navigation";
import InvitationActions from "@/components/events/InvitationActions";
import Bouton from "@/components/site/Bouton";
import { getPlatformAdmin } from "@/lib/auth/platform-admin";
import { PACK_LABELS, PLACE_LABELS, REQUEST_STATUS_LABELS, formatEventDate, formatEventTime } from "@/lib/events/constants";
import { getInvitation } from "@/lib/events/data";
import { invitationPath, invitationQrSvg } from "@/lib/events/invitation";
import { appOrigin } from "@/lib/utils/app-url";
import "@/components/site/webinaires/webinaires.css";

// Page personnelle (nom, adresse, QR code) : toujours rendue à la requête, jamais mise en cache.
export const dynamic = "force-dynamic";

// Page personnelle : jamais indexée.
export const metadata: Metadata = { title: "Votre invitation | ELMES-TEKA", robots: { index: false, follow: false } };

export default async function InvitationPage({ params }: { params: Promise<{ code: string }> }) {
  const [invitation, admin] = await Promise.all([getInvitation((await params).code), getPlatformAdmin()]);
  if (!invitation) notFound();

  const { event } = invitation;
  const qr = await invitationQrSvg(`${await appOrigin()}${invitationPath(invitation.code)}`);
  const active = event.status === "OPEN" || event.status === "SCHEDULED";
  const attended = invitation.status === "ATTENDED" || invitation.status === "CUSTOMER";
  const signupHref = event.promoCode ? `/signup?plan=${event.pack}&code=${encodeURIComponent(event.promoCode)}` : `/signup?plan=${event.pack}`;

  const online = event.format === "WEBINAIRE";

  return (
    <section className="wb-billet">
      <div className="st-carte">
        <header>
          <p>Invitation personnelle</p>
          <h1 className="st-titre">{event.title}</h1>
          <p>{invitation.fullName}</p>
        </header>

        <div className="wb-billet-corps">
          {!active ? (
            <div className="wb-billet-message" data-statut={event.status}>
              <p><strong>
                {event.status === "CANCELLED" ? "Événement annulé" : event.status === "POSTPONED" ? "Événement reporté" : "Événement terminé"}
              </strong></p>
              {event.statusMessage && <p>{event.statusMessage}</p>}
            </div>
          ) : (
            <dl>
              <div>
                <dt>Quand</dt>
                <dd>{formatEventDate(event.startsAt)} à {formatEventTime(event.startsAt)}</dd>
              </div>
              <div>
                <dt>Où</dt>
                <dd>
                  {online ? (
                    event.meetingUrl ? (
                      <a href={event.meetingUrl} target="_blank" rel="noopener noreferrer">Rejoindre le webinaire</a>
                    ) : (
                      "En ligne : le lien vous sera envoyé avant le début."
                    )
                  ) : (
                    [event.venueName, event.venueAddress, event.commune, event.province !== "Kinshasa" ? event.province : ""].filter(Boolean).join(", ")
                  )}
                </dd>
              </div>
              <div>
                <dt>Statut</dt>
                <dd>{REQUEST_STATUS_LABELS[invitation.status]}</dd>
              </div>
              {invitation.place && (
                <div>
                  <dt>Place</dt>
                  <dd>{PLACE_LABELS[invitation.place]}</dd>
                </div>
              )}
            </dl>
          )}

          {active && (
            <div className="text-center">
              {/* SVG généré côté serveur par la librairie qrcode à partir de l'URL de cette page. */}
              <div className="mx-auto w-56" dangerouslySetInnerHTML={{ __html: qr }} />
              <p className="wb-billet-code">{invitation.code}</p>
              <p>{online ? "Votre code personnel. Invitation nominative." : "Présentez ce QR code à l'entrée. Invitation nominative."}</p>
            </div>
          )}

          {active && <InvitationActions code={invitation.code} canConfirm={invitation.status === "INVITED"} isAdmin={Boolean(admin)} />}

          {attended && (
            <div className="wb-billet-message">
              <p><strong>{online ? "Merci d'avoir participé." : "Merci d'être venu(e)."}</strong></p>
              <p>
                Offre réservée aux participants sur le pack {PACK_LABELS[event.pack]}
                {event.promoCode ? <> avec le code <strong>{event.promoCode}</strong></> : null}.
              </p>
              <Bouton variante="nuit" href={signupHref} className="mt-4">Créer mon compte</Bouton>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
