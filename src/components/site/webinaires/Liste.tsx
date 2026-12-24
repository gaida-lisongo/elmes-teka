import Image from "next/image";
import Link from "next/link";
import { WEBINAIRES } from "@/content/site/webinaires";
import { ArrowRightIcon } from "@/icons";
import { EVENT_STATUS_LABELS } from "@/lib/events/constants";
import type { PublicEventRow } from "@/lib/events/data";
import Bouton from "../Bouton";
import Section from "../Section";
import Apparait from "../smart/Apparait";
import Titre from "../Titre";
import { choisirProchain, dureeLisible, estPasse, insecables, lieuLisible } from "./dates";
import Etapes from "./Etapes";
import GrandeDate from "./GrandeDate";
import { photoEvenement } from "./photo";

const { titre, coupe, texte, prochain: PROCHAIN, bouton, aucun, dates, passes } = WEBINAIRES;

function action(e: PublicEventRow, passe: boolean) {
  if (e.status === "OPEN" && !passe) return bouton;
  if (e.status === "DONE" && e.gallery.length > 0) return "Voir les photos";
  return e.format === "WEBINAIRE" ? "Voir le webinaire" : "Voir l'événement";
}

/** Une ligne par événement : photo, date, titre. Le statut est toujours écrit. */
function Lignes({ events }: { events: PublicEventRow[] }) {
  return (
    <ul className="wb-lignes">
      {events.map((e) => {
        const passe = estPasse(e);
        const statut = passe && (e.status === "OPEN" || e.status === "SCHEDULED") ? "DONE" : e.status;
        const photo = photoEvenement(e);
        return (
          <li key={e.id}>
            <Apparait>
              <Link href={`/evenements/${e.slug}`} className="wb-ligne">
                <span className="wb-ligne-photo">
                  <Image src={photo.src} alt="" fill sizes="(min-width: 64rem) 22rem, (min-width: 48rem) 34vw, 92vw" />
                </span>
                <div className="wb-ligne-quoi">
                  <p className="wb-statut" data-statut={statut}>{EVENT_STATUS_LABELS[statut]}</p>
                  <h3 className="st-titre st-titre--3">{insecables(e.title)}</h3>
                  {e.tagline && <p>{insecables(e.tagline)}</p>}
                </div>
                <div className="wb-ligne-quand">
                  <GrandeDate iso={e.startsAt}><p>{lieuLisible(e)}</p></GrandeDate>
                  <span className="wb-ligne-action">{action(e, passe)} <ArrowRightIcon aria-hidden="true" /></span>
                </div>
              </Link>
            </Apparait>
          </li>
        );
      })}
    </ul>
  );
}

export default function Liste({ upcoming, past }: { upcoming: PublicEventRow[]; past: PublicEventRow[] }) {
  const prochain = choisirProchain(upcoming);
  const autres = upcoming.filter((e) => e.id !== prochain?.id);
  return (
    <>
      <section className="st-section--clair wb-ouverture" aria-labelledby="titre-page">
        <div className="st-conteneur wb-vitrine">
          <div className="wb-vitrine-texte">
            <Titre niveau={1} geant coupe={coupe} id="titre-page">{titre}</Titre>
            <p className="st-texte">{insecables(texte)}</p>
          </div>
          <div className="st-carte st-carte--nuit wb-prochain st-entree">
            {prochain ? (
              <>
                <p className="wb-prochain-nom">{PROCHAIN[prochain.format]}</p>
                <GrandeDate iso={prochain.startsAt}>
                  <p>{lieuLisible(prochain)}, {dureeLisible(prochain.durationMinutes)}, gratuit</p>
                </GrandeDate>
                <h2 className="st-titre st-titre--3">{insecables(prochain.title)}</h2>
                {prochain.tagline && <p>{insecables(prochain.tagline)}</p>}
                <Bouton href={`/evenements/${prochain.slug}`}>{action(prochain, false)}</Bouton>
              </>
            ) : (
              <p className="st-texte">{aucun}</p>
            )}
          </div>
        </div>
      </section>

      {autres.length > 0 && (
        <Section aria-labelledby="t-dates">
          <Apparait><Titre id="t-dates" coupe={dates.coupe}>{dates.titre}</Titre></Apparait>
          <Lignes events={autres} />
        </Section>
      )}

      <Etapes format={prochain?.format ?? "WEBINAIRE"} />

      {past.length > 0 && (
        <Section aria-labelledby="t-passes">
          <Apparait><Titre id="t-passes" coupe={passes.coupe}>{passes.titre}</Titre></Apparait>
          <Lignes events={past} />
        </Section>
      )}
    </>
  );
}
