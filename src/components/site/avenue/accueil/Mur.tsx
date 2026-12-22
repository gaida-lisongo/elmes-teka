import PromoBanner from "@/components/marketing/PromoBanner";
import Bouton from "@/components/site/Bouton";
import { choisirProchain, lieuLisible, morceauxDate } from "@/components/site/webinaires/dates";
import { FAQ } from "@/content/site/accueil";
import { formatEventTime } from "@/lib/events/constants";
import { getPublicEvents } from "@/lib/events/data";

/** Le mur des questions : écrit à même la peinture, avec l'affiche du prochain webinaire collée dessus. */
export default async function Mur() {
  const { upcoming } = await getPublicEvents().catch((e) => {
    console.error("[ACCUEIL] webinaires illisibles", e);
    return { upcoming: [] };
  });
  const prochain = choisirProchain(upcoming.filter((e) => e.format === "WEBINAIRE"));
  const date = prochain && morceauxDate(prochain.startsAt);
  return (
    <>
      <div className="mu-promo">
        <PromoBanner />
      </div>
      <section className="mu-mur" aria-labelledby="t-questions">
        <div className="st-conteneur mu-grille">
          <div>
            <h2 id="t-questions" className="m-titre mu-titre">{FAQ.titre}</h2>
            <dl className="mu-questions">
              {FAQ.liste.map(({ q, a }) => (
                <div key={q}>
                  <dt>{q}</dt>
                  <dd>{a}</dd>
                </div>
              ))}
            </dl>
          </div>
          <aside className="mu-affiche" aria-labelledby="t-webinaire">
            {prochain && date ? (
              <>
                <p className="mu-affiche-quoi">{lieuLisible(prochain)}</p>
                <p className="mu-affiche-date">
                  <span>{date.semaine}</span>
                  <strong>{date.jour}</strong>
                  <span>{date.mois}</span>
                </p>
                <p className="mu-affiche-heure">à {formatEventTime(prochain.startsAt)}, heure de Kinshasa</p>
                <h2 id="t-webinaire">{prochain.title}</h2>
                <Bouton href={`/evenements/${prochain.slug}`}>Voir ce webinaire</Bouton>
              </>
            ) : (
              <>
                <p className="mu-affiche-quoi">En ligne</p>
                <h2 id="t-webinaire">Posez vos questions à un webinaire.</h2>
                <p>La prochaine date sera affichée sur la page des webinaires.</p>
                <Bouton href="/evenements">Voir les webinaires</Bouton>
              </>
            )}
          </aside>
        </div>
      </section>
    </>
  );
}
