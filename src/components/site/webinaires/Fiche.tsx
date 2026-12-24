import Image from "next/image";
import Link from "next/link";
import InvitationRequestForm from "@/components/events/InvitationRequestForm";
import InvitationStickyCta from "@/components/events/InvitationStickyCta";
import { FICHE, WEBINAIRES } from "@/content/site/webinaires";
import { CheckLineIcon } from "@/icons";
import { EVENT_STATUS_LABELS, PACK_LABELS, elmesWhatsapp, eventLocationLabel } from "@/lib/events/constants";
import type { PublicEventRow } from "@/lib/events/data";
import Bouton from "../Bouton";
import Section from "../Section";
import Apparait from "../smart/Apparait";
import Titre from "../Titre";
import { coupeTitre, dureeLisible, insecables } from "./dates";
import Etapes from "./Etapes";
import GrandeDate from "./GrandeDate";
import { photoEvenement } from "./photo";

/** Le cadre `#invitation` : le formulaire si les demandes sont ouvertes, sinon l'état de l'événement. */
function Invitation({ event }: { event: PublicEventRow }) {
  if (event.status === "OPEN") {
    return (
      <>
        <h2 className="st-titre st-titre--3">{WEBINAIRES.bouton}</h2>
        <p className="wb-cadre-note">Gratuit, {event.seats} places, réponse sur WhatsApp.</p>
        <InvitationRequestForm slug={event.slug} title={event.title} whatsapp={elmesWhatsapp()} province={event.province} format={event.format} />
      </>
    );
  }
  const { nom } = FICHE[event.format];
  const etats = {
    DONE: { titre: "Cette session est terminée", texte: "Merci à toutes et à tous." },
    POSTPONED: { titre: `Cet ${nom} est reporté`, texte: event.statusMessage },
    CANCELLED: { titre: `Cet ${nom} est annulé`, texte: event.statusMessage },
    SCHEDULED: { titre: "Les demandes sont closes", texte: "Les invitations ont été envoyées." },
    DRAFT: { titre: "Les demandes sont closes", texte: "" },
  };
  const etat = etats[event.status];
  return (
    <div className="wb-etat" data-statut={event.status}>
      <h2 className="st-titre st-titre--3">{etat.titre.replace("Cet webinaire", "Ce webinaire")}</h2>
      {etat.texte && <p>{etat.texte}</p>}
      <Bouton variante="nuit" href="/evenements">Voir les webinaires</Bouton>
    </div>
  );
}

function Remerciements({ thanks }: { thanks: PublicEventRow["thanks"] }) {
  return (
    <Section fond="clair" aria-labelledby="t-merci">
      <div className="wb-deux">
        <Titre id="t-merci">Remerciements</Titre>
        <div className="wb-merci">
          {thanks.text && thanks.text.split(/\n\s*\n/).map((p, i) => <p key={i} className="st-texte">{p}</p>)}
          {thanks.speakers.length > 0 && (
            <div>
              <h3 className="st-titre st-titre--3">Intervenants</h3>
              <ul className="wb-personnes">
                {thanks.speakers.map((s) => (
                  <li key={s.name}><strong>{s.name}</strong>{s.role && <span>{s.role}</span>}</li>
                ))}
              </ul>
            </div>
          )}
          {thanks.partners.length > 0 && (
            <div>
              <h3 className="st-titre st-titre--3">Partenaires</h3>
              <ul className="wb-partenaires">
                {thanks.partners.map((p) => {
                  const contenu = p.logoUrl
                    ? <Image src={p.logoUrl} alt={p.name} width={120} height={48} className="h-12 w-auto object-contain" />
                    : <strong>{p.name}</strong>;
                  return (
                    <li key={p.name} className="st-carte">
                      {p.url ? <a href={p.url} target="_blank" rel="noopener noreferrer">{contenu}</a> : <span>{contenu}</span>}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </Section>
  );
}

export default function Fiche({ event }: { event: PublicEventRow }) {
  const enLigne = event.format === "WEBINAIRE";
  const textes = FICHE[event.format];
  const open = event.status === "OPEN";
  const ended = event.status === "DONE";
  const { thanks } = event;
  const hasThanks = thanks.text || thanks.speakers.length > 0 || thanks.partners.length > 0;
  const photo = photoEvenement(event);

  return (
    <>
      <section id="event-hero" className="wb-une" aria-labelledby="titre-page">
        <div className="st-conteneur wb-une-grille">
          <div className="wb-une-quoi">
            <nav aria-label="Fil d'Ariane"><Link href="/evenements" className="wb-retour">Webinaires</Link></nav>
            <p className="wb-statut" data-statut={event.status}>{EVENT_STATUS_LABELS[event.status]}</p>
            <Titre niveau={1} id="titre-page" coupe={coupeTitre(insecables(event.title))}>{insecables(event.title)}</Titre>
            {event.tagline && <p className="wb-accroche">{insecables(event.tagline)}</p>}
            <GrandeDate iso={event.startsAt}>
              <p>{enLigne ? textes.lieu : `${eventLocationLabel(event)}, entrée gratuite`}</p>
            </GrandeDate>
          </div>
          <div id="invitation" className="st-carte wb-cadre">
            <Invitation event={event} />
          </div>
          <dl className="wb-faits">
            <div><dt>Durée</dt><dd>{dureeLisible(event.durationMinutes)}</dd></div>
            <div><dt>Places</dt><dd>{event.seats}, sur invitation</dd></div>
            <div><dt>{enLigne ? "Connexion" : "Lieu"}</dt><dd>{textes.acces}</dd></div>
            <div><dt>Pack présenté</dt><dd>{PACK_LABELS[event.pack]}</dd></div>
          </dl>
        </div>
      </section>

      {/* L'histoire (event.story) n'est pas affichée : elle est racontée pendant le direct. */}
      {(event.summary || event.highlights.length > 0) && (
        <Section aria-labelledby={event.highlights.length > 0 ? "t-points" : undefined}>
          <div className="wb-apprendre">
            <Apparait className="wb-apprendre-photo">
              <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 64rem) 36rem, 92vw" />
            </Apparait>
            <Apparait retard={0.1}>
              {event.highlights.length > 0 && <Titre id="t-points" coupe={textes.pointsCoupe}>{textes.points}</Titre>}
              {event.summary && <p className="st-chapeau">{insecables(event.summary)}</p>}
              {event.highlights.length > 0 && (
                <ul className="wb-points">
                  {event.highlights.map((item) => <li key={item}><CheckLineIcon aria-hidden="true" />{insecables(item)}</li>)}
                </ul>
              )}
            </Apparait>
          </div>
        </Section>
      )}

      {event.programme.length > 0 && (
        <Section fond="clair" aria-labelledby="t-programme">
          <div className="wb-deux">
            <Apparait><Titre id="t-programme" coupe="programme">Le programme</Titre></Apparait>
            <Apparait retard={0.1}>
              <ol className="wb-programme">
                {event.programme.map((item, i) => (
                  <li key={i}>{item.time && <strong>{item.time}</strong>}<span>{insecables(item.label)}</span></li>
                ))}
              </ol>
            </Apparait>
          </div>
        </Section>
      )}

      {event.criteria.length > 0 && (
        <Section aria-labelledby="t-qui">
          <div className="wb-deux">
            <Apparait><Titre id="t-qui" coupe="qui">Pour qui ?</Titre></Apparait>
            <Apparait retard={0.1}>
              <ul className="wb-qui">{event.criteria.map((item) => <li key={item}>{insecables(item)}</li>)}</ul>
            </Apparait>
          </div>
        </Section>
      )}

      {open && (
        <Etapes format={event.format} fond="clair">
          <Bouton variante="nuit" href="#invitation">{WEBINAIRES.bouton}</Bouton>
        </Etapes>
      )}

      {ended && event.gallery.length > 0 && (
        <Section aria-labelledby="t-galerie">
          <Titre id="t-galerie">Galerie</Titre>
          <div className="wb-galerie">
            {event.gallery.map((p, i) => (
              <figure key={p.url}>
                <a href={p.url} target="_blank" rel="noopener noreferrer">
                  <Image src={p.url} alt={p.caption || `Photo ${i + 1}`} fill sizes={i === 0 ? "(min-width: 48rem) 66vw, 92vw" : "(min-width: 48rem) 33vw, 50vw"} />
                </a>
                {p.caption && <figcaption>{p.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </Section>
      )}

      {ended && hasThanks && <Remerciements thanks={thanks} />}
      {open && <InvitationStickyCta seats={event.seats} />}
    </>
  );
}
