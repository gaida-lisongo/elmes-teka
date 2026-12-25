import Link from "next/link";
import { shotSrc, videoSrc } from "@/components/guide/media";
import { GUIDE_TOPICS, getTopic, type GuideStep, type GuideTopic } from "@/content/guide";
import { COUPES, SECONDES } from "@/content/site/guide";
import { AngleRightIcon, ArrowRightIcon, CheckLineIcon, ChevronDownIcon } from "@/icons";
import Section from "../Section";
import Apparait from "../smart/Apparait";
import Titre from "../Titre";
import Ecran from "./Ecran";
import Reperes from "./Reperes";
import { insecables, phrases } from "./texte";

/** « Menu › Clients » : le chemin, avec les icônes du site entre les mots. */
function Chemin({ ou }: { ou: string }) {
  return ou.split(" › ").map((mot, i) => (
    <span key={i} className="gd-mot">
      {i > 0 && <><AngleRightIcon aria-hidden="true" /><span className="sr-only">, puis </span></>}
      {insecables(mot)}
    </span>
  ));
}

export function Tete({ fiche }: { fiche: GuideTopic }) {
  return (
    <section className="st-section--clair gd-tete" aria-labelledby="titre-page">
      <div className="st-conteneur">
        <nav className="gd-fil" aria-label="Fil d'Ariane">
          <Link href="/guide">Comment ça marche</Link>
          <AngleRightIcon aria-hidden="true" />
          <span>{fiche.category}</span>
        </nav>
        <div className="gd-tete-grille">
          <div>
            <Titre niveau={1} id="titre-page" coupe={COUPES[fiche.slug]} chapeau={insecables(fiche.summary)}>{insecables(fiche.title)}</Titre>
            <dl className="gd-faits">
              <div><dt>Pour qui</dt><dd>{fiche.role}</dd></div>
              <div><dt>Durée</dt><dd>{fiche.duration}</dd></div>
              <div><dt>Où le trouver</dt>{fiche.where.split(" · ").map((ou) => <dd key={ou}><Chemin ou={ou} /></dd>)}</div>
            </dl>
          </div>
          <div className="st-carte st-carte--nuit gd-apport">
            <h2>Ce que ça vous apporte</h2>
            <p className="gd-apport-texte">{insecables(fiche.benefit)}</p>
            {fiche.prerequisites.length > 0 && (
              <>
                <h2>Avant de commencer</h2>
                <ul>
                  {fiche.prerequisites.map((point) => (
                    <li key={point}><CheckLineIcon aria-hidden="true" />{insecables(point)}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Etape({ etape, no, fiche }: { etape: GuideStep; no: number; fiche: GuideTopic }) {
  const src = shotSrc(etape.shot);
  return (
    <li id={`etape-${no}`} className="gd-etape">
      <Apparait>
        <div className="gd-etape-tete">
          <span className="gd-etape-no" aria-hidden="true">{no}</span>
          <h2 className="st-titre st-titre--3"><span className="sr-only">Étape {no} : </span>{insecables(etape.title)}</h2>
          <div className="gd-etape-texte">
            {phrases(etape.text).map((phrase) => <p key={phrase}>{phrase}</p>)}
            {etape.tip && <p className="gd-astuce"><strong>Astuce{"\u00a0"}: </strong>{insecables(etape.tip)}</p>}
          </div>
        </div>
        {etape.shot && src && <Ecran id={etape.shot} src={src} alt={`${fiche.title} : ${etape.title}`} />}
      </Apparait>
    </li>
  );
}

export function Etapes({ fiche }: { fiche: GuideTopic }) {
  const video = videoSrc(fiche.video);
  const secondes = fiche.video ? SECONDES[fiche.video] : undefined;
  return (
    <div className="st-section--blanc gd-corps">
      <div className="st-conteneur gd-corps-grille">
        <Reperes etapes={fiche.steps.map((etape) => etape.title)} video={Boolean(video)} questions={fiche.faq.length > 0} />
        <div className="gd-lecture-colonne">
          {video && (
            <section id="video" className="gd-video" aria-labelledby="t-video">
              <h2 id="t-video" className="st-titre st-titre--3">La démonstration en vidéo</h2>
              <p className="st-note">{secondes ? `${secondes} secondes, sans son. ` : ""}Sur téléphone, passez en plein écran pour mieux lire.</p>
              <video controls playsInline muted preload="none" width={1280} height={800} poster={video.poster ?? undefined} aria-label={`Démonstration vidéo : ${fiche.title}`}>
                <source src={video.src} type="video/mp4" />
                Votre navigateur ne lit pas les vidéos.
              </video>
            </section>
          )}
          <ol className="gd-etapes">
            {fiche.steps.map((etape, i) => <Etape key={etape.title} etape={etape} no={i + 1} fiche={fiche} />)}
          </ol>
        </div>
      </div>
    </div>
  );
}

export function Suite({ fiche }: { fiche: GuideTopic }) {
  const rang = GUIDE_TOPICS.indexOf(fiche);
  const avant = GUIDE_TOPICS[rang - 1];
  const apres = GUIDE_TOPICS[rang + 1];
  const voisines = fiche.related.map(getTopic).filter((f) => f !== undefined);
  return (
    <Section fond="clair" aria-label="Pour continuer">
      <div className="gd-bas">
        {fiche.faq.length > 0 && (
          <section id="faq" aria-labelledby="t-faq">
            <Titre id="t-faq" coupe="fréquentes">Questions fréquentes</Titre>
            <div className="gd-faq">
              {fiche.faq.map(({ q, a }, i) => (
                <details key={q} open={i === 0}>
                  <summary>{insecables(q)}<ChevronDownIcon aria-hidden="true" /></summary>
                  <p>{insecables(a)}</p>
                </details>
              ))}
            </div>
          </section>
        )}
        {voisines.length > 0 && (
          <section className="st-carte gd-voisines" aria-labelledby="t-voisines">
            <h2 id="t-voisines" className="st-titre st-titre--3">Pour aller plus loin</h2>
            <ul>
              {voisines.map(({ slug, title, summary }) => (
                <li key={slug}>
                  <Link href={`/guide/${slug}`}>
                    <span><strong>{insecables(title)}</strong>{insecables(summary)}</span>
                    <ArrowRightIcon aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <nav className="gd-suite" aria-label="Autres fiches">
        <Link href={apres ? `/guide/${apres.slug}` : "/guide#parcours"} className="gd-suivante">
          <span>{apres ? "Fiche suivante" : "Vous avez vu la dernière fiche"}</span>
          <strong>{apres ? insecables(apres.title) : "Revoir toutes les fiches"}</strong>
          <span className="st-bouton-fleche" aria-hidden="true"><ArrowRightIcon /></span>
        </Link>
        {avant && (
          <Link href={`/guide/${avant.slug}`} className="gd-precedente">
            <span>Fiche précédente</span>
            <strong>{insecables(avant.title)}</strong>
          </Link>
        )}
      </nav>
    </Section>
  );
}
