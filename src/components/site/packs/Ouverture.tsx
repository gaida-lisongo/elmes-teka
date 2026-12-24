import Image from "next/image";
import type { CSSProperties } from "react";
import { AIDE_AU_CHOIX, PACKS, PACKS_INTRO, type PackTexte } from "@/content/site/packs";
import { CheckLineIcon } from "@/icons";
import { PLANS } from "@/lib/payments/plans";
import Bouton from "../Bouton";
import Titre from "../Titre";

/** Anciennes ancres de la page (/packs#starter…) : à garder. */
const ancre = (pack: PackTexte) => pack.plan.toLowerCase();

function Pack({ pack, rang }: { pack: PackTexte; rang: number }) {
  const premium = pack.plan === "PREMIUM";
  const { name, annualUsd } = PLANS[pack.plan];
  return (
    <article
      id={ancre(pack)}
      aria-labelledby={`t-${ancre(pack)}`}
      className={`st-carte pk-pack pk-pack--${ancre(pack)} st-entree${premium ? " st-carte--nuit" : ""}`}
      style={{ "--retard": `${rang * 0.08}s` } as CSSProperties}
    >
      {premium && (
        <div className="pk-photo">
          <Image src="/images/smart/patron.webp" alt="Un patron consulte son téléphone dans sa voiture." fill priority sizes="(min-width: 64rem) 26rem, (min-width: 48rem) 45vw, 92vw" />
        </div>
      )}
      <div className="pk-corps">
        <h2 id={`t-${ancre(pack)}`} className="st-titre st-titre--3">{name}</h2>
        <p className="pk-prix"><strong>{annualUsd} $</strong> par an</p>
        <p className="pk-accroche">{pack.accroche}</p>
        <p>{pack.pour}</p>
        <ul>
          {pack.points.map((point) => (
            <li key={point}><CheckLineIcon aria-hidden="true" />{point}</li>
          ))}
        </ul>
        <div className="pk-actions">
          <Bouton variante="nuit" href={pack.bouton.href}>{pack.bouton.libelle}</Bouton>
          <Bouton variante="lien" href="#comparer">Comparer</Bouton>
        </div>
      </div>
    </article>
  );
}

/** Le titre et les trois packs dans un même tableau : Premium monte à côté du titre sur grand écran. */
export default function Ouverture() {
  return (
    <section className="st-section--clair pk-ouverture" aria-labelledby="titre-page">
      <div className="st-conteneur pk-grille">
        <div className="pk-intro">
          <Titre niveau={1} coupe={PACKS_INTRO.coupe} id="titre-page" chapeau={PACKS_INTRO.texte}>{PACKS_INTRO.titre}</Titre>
          <Bouton variante="lien" href="#aide">{AIDE_AU_CHOIX.titre}</Bouton>
          <nav className="pk-sauts" aria-label="Les packs">
            {PACKS.map((pack) => (
              <a key={pack.plan} href={`#${ancre(pack)}`}>
                {PLANS[pack.plan].name} <strong>{PLANS[pack.plan].annualUsd} $</strong>
              </a>
            ))}
          </nav>
        </div>
        {PACKS.map((pack, i) => (
          <Pack key={pack.plan} pack={pack} rang={i} />
        ))}
      </div>
    </section>
  );
}
