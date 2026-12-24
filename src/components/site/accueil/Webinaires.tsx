import Image from "next/image";
import Link from "next/link";
import { SECTIONS } from "@/content/site/accueil";
import { ArrowRightIcon } from "@/icons";
import { formatEventTime } from "@/lib/events/constants";
import { getPublicEvents } from "@/lib/events/data";
import Bouton from "../Bouton";
import Section from "../Section";
import Apparait from "../smart/Apparait";
import Titre from "../Titre";
import { aVenir, morceauxDate } from "../webinaires/dates";

const { titre, coupe, sansDate } = SECTIONS.webinaires;

/** Les trois prochains webinaires, lus dans la base. */
export default async function Webinaires() {
  const { upcoming } = await getPublicEvents().catch((e) => {
    console.error("[ACCUEIL] webinaires illisibles", e);
    return { upcoming: [] };
  });
  const prochains = aVenir(upcoming.filter((e) => e.format === "WEBINAIRE")).slice(0, 3);
  return (
    <Section fond="nuit" aria-labelledby="t-webinaires">
      <div className="ac-webinaires">
        <Apparait className="ac-webinaires-photo">
          <Image src="/images/smart/webinaire.webp" alt="Le soir, une commerçante suit un webinaire sur son téléphone et prend des notes." fill sizes="(min-width: 64rem) 36rem, 100vw" />
        </Apparait>
        <Apparait retard={0.1}>
          <Titre id="t-webinaires" coupe={coupe}>{titre}</Titre>
          {prochains.length > 0 ? (
            <ul className="ac-dates">
              {prochains.map((e) => {
                const date = morceauxDate(e.startsAt);
                return (
                  <li key={e.id}>
                    <Link href={`/evenements/${e.slug}`}>
                      <span className="ac-date"><strong>{date.jour}</strong> {date.mois}</span>
                      <span className="ac-date-quoi">
                        <strong>{e.title}</strong>
                        <span>En ligne, {date.semaine} à {formatEventTime(e.startsAt)}, heure de Kinshasa</span>
                      </span>
                      <ArrowRightIcon aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="st-chapeau">{sansDate}</p>
          )}
          <Bouton variante="nuit" href="/evenements" className="mt-8">Voir les webinaires</Bouton>
        </Apparait>
      </div>
    </Section>
  );
}
