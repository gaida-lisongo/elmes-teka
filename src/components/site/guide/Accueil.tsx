import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { videoSrc } from "@/components/guide/media";
import { GUIDE_CATEGORIES, GUIDE_PATH, GUIDE_TOPICS, getTopic } from "@/content/guide";
import { GUIDE_FICHES, GUIDE_FIN, GUIDE_INTRO, GUIDE_VIDEOS, SECONDES } from "@/content/site/guide";
import { ArrowRightIcon, VideoIcon } from "@/icons";
import Bouton from "../Bouton";
import Section from "../Section";
import Apparait from "../smart/Apparait";
import Defilement from "../smart/Defilement";
import Titre from "../Titre";
import FiltreRole from "./FiltreRole";
import { insecables, lecteurs } from "./texte";

/** Le titre et, dans le même écran, les six premières fiches à suivre. */
export function Ouverture() {
  return (
    <section className="st-section--clair gd-ouverture" aria-labelledby="titre-page">
      <div className="st-conteneur gd-ouverture-grille">
        <div className="gd-intro">
          <Titre niveau={1} id="titre-page" coupe={GUIDE_INTRO.coupe} chapeau={insecables(GUIDE_INTRO.texte)}>{GUIDE_INTRO.titre}</Titre>
          <div className="gd-actions">
            <Bouton href={`/guide/${GUIDE_PATH[0].slug}`}>{GUIDE_INTRO.bouton}</Bouton>
            <Bouton variante="lien" href="#parcours">{GUIDE_INTRO.lien}</Bouton>
          </div>
        </div>
        <div className="st-carte st-carte--nuit gd-chemin st-entree" style={{ "--retard": "0.08s" } as CSSProperties}>
          <h2 className="st-titre st-titre--3">{GUIDE_INTRO.chemin}</h2>
          <p className="st-note">{GUIDE_INTRO.cheminTexte}</p>
          <ol>
            {GUIDE_PATH.map(({ slug, label }, i) => (
              <li key={slug}>
                <Link href={`/guide/${slug}`}>
                  <span className="gd-chemin-no" aria-hidden="true">{i + 1}</span>
                  <span className="gd-chemin-nom">{label}<small>{getTopic(slug)?.duration}</small></span>
                  <ArrowRightIcon aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

export function Videos() {
  const fiches = GUIDE_TOPICS.flatMap((fiche) => {
    const poster = videoSrc(fiche.video)?.poster;
    return fiche.video && poster ? [{ ...fiche, poster, secondes: SECONDES[fiche.video] }] : [];
  });
  if (!fiches.length) return null;
  return (
    <Section fond="nuit" className="gd-videos" aria-labelledby="t-videos">
      <Apparait className="st-tete">
        <Titre id="t-videos" coupe={GUIDE_VIDEOS.coupe}>{GUIDE_VIDEOS.titre}</Titre>
        <div><p className="st-texte">{GUIDE_VIDEOS.texte}</p></div>
      </Apparait>
      <Defilement libelle="Les vidéos">
        {fiches.map(({ slug, title, poster, secondes }) => (
          <Link key={slug} href={`/guide/${slug}#video`} className="gd-vignette">
            <span className="gd-vignette-image">
              <Image src={poster} alt="" fill sizes="(min-width: 48rem) 28rem, 80vw" />
              <span className="gd-lecture" aria-hidden="true"><VideoIcon /></span>
            </span>
            <strong>{title}</strong>
            {secondes && <span>{secondes} secondes</span>}
          </Link>
        ))}
      </Defilement>
    </Section>
  );
}

export function Fiches() {
  return (
    <Section id="parcours" aria-labelledby="t-fiches">
      <Apparait className="st-tete">
        <Titre id="t-fiches" coupe={GUIDE_FICHES.coupe}>{GUIDE_FICHES.titre}</Titre>
        <div><p className="st-texte">{GUIDE_FICHES.texte}</p></div>
      </Apparait>
      <FiltreRole>
        {GUIDE_CATEGORIES.map((categorie) => {
          const fiches = GUIDE_TOPICS.filter((fiche) => fiche.category === categorie);
          if (!fiches.length) return null;
          return (
            <div key={categorie} className="gd-groupe" data-lecteurs={[...new Set(fiches.flatMap((f) => lecteurs(f.role)))].join(" ")}>
              <h3 className="st-titre st-titre--3">{categorie}</h3>
              <ul>
                {fiches.map((fiche) => (
                  <li key={fiche.slug} data-lecteurs={lecteurs(fiche.role).join(" ")}>
                    <Link href={`/guide/${fiche.slug}`} className="gd-ligne">
                      <span className="gd-ligne-quoi">
                        <strong>{insecables(fiche.title)}</strong>
                        <span>{fiche.summary}</span>
                      </span>
                      <span className="gd-ligne-faits">
                        <span>{fiche.role}</span>
                        <span>{fiche.steps.length} étapes{videoSrc(fiche.video) && ", avec vidéo"}</span>
                      </span>
                      <ArrowRightIcon aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </FiltreRole>
    </Section>
  );
}

export function Fin() {
  return (
    <Section fond="clair" aria-labelledby="t-fin">
      <Apparait className="gd-fin">
        <div className="gd-fin-photo">
          <Image src="/images/smart/webinaire.webp" alt="Une commerçante suit un webinaire le soir, avec un cahier." fill sizes="(min-width: 64rem) 36rem, 92vw" />
        </div>
        <div>
          <Titre id="t-fin" coupe={GUIDE_FIN.coupe} chapeau={GUIDE_FIN.texte}>{insecables(GUIDE_FIN.titre)}</Titre>
          <div className="gd-actions">
            <Bouton variante="nuit" href={GUIDE_FIN.bouton.href}>{GUIDE_FIN.bouton.libelle}</Bouton>
            <Bouton variante="lien" href={GUIDE_FIN.lien.href}>{GUIDE_FIN.lien.libelle}</Bouton>
          </div>
        </div>
      </Apparait>
    </Section>
  );
}
