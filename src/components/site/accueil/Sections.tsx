import Money from "@/components/common/Money";
import { APPEL_FINAL, CHAPITRES, DEMO, ETAPES, FAQ, SECTIONS } from "@/content/site/accueil";
import { BoxIconLine, CheckLineIcon, ChevronDownIcon, DocsIcon, EyeIcon } from "@/icons";
import { PLANS, PLAN_KEYS, type Plan } from "@/lib/payments/plans";
import Bouton from "../Bouton";
import { BOUTIQUES, DEPENSE, DOSSIER, JOUR_SOIR } from "../ecrans/calculs";
import Section from "../Section";
import Apparait from "../smart/Apparait";
import CadreTrois from "../smart/CadreTrois";
import CartePhoto from "../smart/CartePhoto";
import Exemple from "../smart/Exemple";
import PanneauDecale from "../smart/PanneauDecale";
import VuePhoto from "../smart/VuePhoto";
import Titre from "../Titre";
import Conseiller from "./Conseiller";
import Journee from "./Journee";

const [, VENTE, STOCK, PATRON, SOIR, PLUSIEURS, DOSSIER_TEXTE, CONSEILLER] = CHAPITRES;

/** Section nuit : ce que font le vendeur, le stock et le patron. */
export function Suivi() {
  const { titre, coupe, texte } = SECTIONS.suivi;
  return (
    <Section fond="nuit" aria-labelledby="t-suivi">
      <Apparait className="st-tete">
        <Titre id="t-suivi" coupe={coupe}>{titre}</Titre>
        <div>
          <p className="st-texte">{texte}</p>
          <Bouton variante="nuit" href={ETAPES.lien.href}>{ETAPES.lien.libelle}</Bouton>
        </div>
      </Apparait>
      <CadreTrois>
        <CartePhoto id={VENTE.id} titre={VENTE.titre} icone={<DocsIcon />} photo={{ src: "/images/smart/comptoir.webp", alt: "Des mains notent une vente sur un téléphone, au-dessus d'un comptoir.", cadrage: "35% 40%" }}>
          <p>{VENTE.texte}</p>
        </CartePhoto>
        <CartePhoto id={STOCK.id} titre={STOCK.titre} icone={<BoxIconLine />} photo={{ src: "/images/smart/stock.webp", alt: "Un magasinier vérifie son téléphone entre des sacs et des cartons.", cadrage: "60% 40%" }}>
          <p>{STOCK.texte}</p>
        </CartePhoto>
        <CartePhoto id={PATRON.id} titre={PATRON.titre} icone={<EyeIcon />} photo={{ src: "/images/smart/patron.webp", alt: "Un patron consulte son téléphone dans sa voiture.", cadrage: "55% 60%", zoom: 1.5 }}>
          <p>{PATRON.texte}</p>
        </CartePhoto>
      </CadreTrois>
    </Section>
  );
}

/** Le compte du soir, avec l'écran du patron à essayer. */
export function Soir() {
  const { depense, mention } = DEMO;
  return (
    <Section id={SOIR.id} aria-labelledby="t-soir">
      <div className="ac-soir">
        <Apparait>
          <Titre id="t-soir" coupe="le compte" chapeau={SOIR.texte}>{SOIR.titre}</Titre>
          <p className="st-note mt-6">{SOIR.retour}</p>
          <p className="st-note mt-2">{SOIR.note}</p>
        </Apparait>
        <Apparait retard={0.1} className="ac-soir-ecran">
          <Journee
            exemple={mention}
            comptes={{
              CDF: { ventes: JOUR_SOIR.ventes.CDF ?? 0, depenses: (JOUR_SOIR.depenses.CDF ?? 0) - DEPENSE.montant },
              USD: { ventes: JOUR_SOIR.ventes.USD ?? 0, depenses: JOUR_SOIR.depenses.USD ?? 0 },
            }}
            depense={{ motif: depense.motif, montant: depense.montantCdf, vendeur: depense.vendeur }}
            textes={{ devise: SOIR.geste ?? "", reponse: PATRON.retour ?? "", attente: PATRON.note ?? "" }}
          />
        </Apparait>
      </div>
    </Section>
  );
}

const VUES = [
  { boutique: 1, large: true, src: "pagnes", alt: "Une boutique de pagnes : la vendeuse déplie un tissu devant une cliente." },
  { boutique: 2, large: false, src: "pharmacie", alt: "Un pharmacien remet un sachet à un client.", cadrage: "40% 45%" },
  { boutique: 0, large: true, src: "vente", alt: "Une boutique d'alimentation avec du riz, de l'huile et du savon.", cadrage: "80% 50%" },
];

export function Boutiques() {
  return (
    <Section fond="clair" id={PLUSIEURS.id} aria-labelledby="t-boutiques">
      <PanneauDecale libelle="Les boutiques d'un même compte" intro={<Titre id="t-boutiques" coupe="dans le" chapeau={PLUSIEURS.texte}>{PLUSIEURS.titre}</Titre>}>
        {VUES.map(({ boutique, large, src, alt, cadrage }) => (
          <VuePhoto key={src} large={large} photo={{ src: `/images/smart/${src}.webp`, alt, cadrage }}>
            <span className="ac-vue-nom">{DEMO.boutiques[boutique].activite} <Exemple /></span>
            <strong><Money amount={BOUTIQUES[boutique].montant} currency="CDF" /></strong>
            {BOUTIQUES[boutique].ventes} ventes aujourd&apos;hui
          </VuePhoto>
        ))}
      </PanneauDecale>
    </Section>
  );
}

const RELEVE = [
  ["Ventes du mois", DOSSIER.ca],
  ["Marge", DOSSIER.marge],
  ["Ce que vous pouvez rembourser par mois", DOSSIER.capacite],
] as const;

/** Le dossier (Business) et le Conseiller (Premium), côte à côte. */
export function Appuis() {
  return (
    <Section aria-label="Dossier de financement et Conseiller">
      <div className="ac-appuis">
        <Apparait id={DOSSIER_TEXTE.id} className="ac-dossier">
          <Titre coupe="préparent">{DOSSIER_TEXTE.titre}</Titre>
          <p className="st-texte">{DOSSIER_TEXTE.texte}</p>
          <div className="st-carte ac-releve">
            <Exemple />
            <dl>
              {RELEVE.map(([nom, montant]) => (
                <div key={nom}>
                  <dt>{nom}</dt>
                  <dd><Money amount={montant} currency="CDF" /></dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="st-note">{DOSSIER_TEXTE.note}</p>
        </Apparait>
        <Apparait id={CONSEILLER.id} retard={0.1} className="st-carte st-carte--nuit ac-soiree">
          <Titre coupe="demandez">{CONSEILLER.titre}</Titre>
          <p className="st-texte">{CONSEILLER.texte}</p>
          <Conseiller libelle={CONSEILLER.geste ?? ""} exemple={DEMO.mention} questions={DEMO.conseiller} />
          <p className="st-note">{CONSEILLER.note}</p>
        </Apparait>
      </div>
    </Section>
  );
}

const PHRASES: Record<Plan, string> = {
  STARTER: "Pour tenir une boutique.",
  BUSINESS: "Pour suivre plusieurs boutiques.",
  PREMIUM: "Pour être conseillé sur vos chiffres.",
};

export function Prix() {
  const { titre, coupe, texte } = SECTIONS.prix;
  return (
    <Section fond="clair" id="packs" aria-labelledby="t-prix">
      {/* Anciens liens /#pricing et /#comparer */}
      <span id="pricing" />
      <span id="comparer" />
      <Apparait className="st-tete">
        <Titre id="t-prix" coupe={coupe}>{titre}</Titre>
        <div>
          <p className="st-texte">{texte}</p>
          <Bouton variante="lien" href="/packs#comparer">Comparer les packs</Bouton>
        </div>
      </Apparait>
      <Apparait className="st-carte ac-prix">
        {PLAN_KEYS.map((cle) => (
          <div key={cle}>
            <h3 className="st-titre st-titre--3">{PLANS[cle].name}</h3>
            <p className="ac-prix-montant"><strong>{PLANS[cle].annualUsd} $</strong> pour 12 mois</p>
            <p className="st-texte">{PHRASES[cle]}</p>
            <ul>
              {PLANS[cle].features.map((f) => (
                <li key={f}><CheckLineIcon aria-hidden="true" />{f}</li>
              ))}
            </ul>
            <Bouton variante="nuit" href={`/signup?plan=${cle}`}>Choisir {PLANS[cle].name}</Bouton>
          </div>
        ))}
      </Apparait>
    </Section>
  );
}

export function Etapes() {
  return (
    <Section id="comment" aria-labelledby="t-etapes">
      <Apparait><Titre id="t-etapes" coupe="du nom">{ETAPES.titre}</Titre></Apparait>
      <ol className="ac-etapes">
        {ETAPES.liste.map((e, i) => (
          <li key={e.titre}>
            <Apparait retard={i * 0.07}>
              <span className="ac-etape-no" aria-hidden="true">{i + 1}</span>
              <h3 className="st-titre st-titre--3">{e.titre}</h3>
              <p>{e.texte}</p>
            </Apparait>
          </li>
        ))}
      </ol>
      <Bouton variante="lien" href={ETAPES.lien.href}>{ETAPES.lien.libelle}</Bouton>
    </Section>
  );
}

export function Questions() {
  return (
    <Section aria-labelledby="t-questions">
      <div className="ac-faq">
        <Titre id="t-questions">{FAQ.titre}</Titre>
        <div>
          {FAQ.liste.map(({ q, a }, i) => (
            <details key={q} open={i === 0}>
              <summary>{q}<ChevronDownIcon aria-hidden="true" /></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </Section>
  );
}

export function Appel() {
  const { titre, texte, boutonPrincipal, boutonSecondaire } = APPEL_FINAL;
  return (
    <Section fond="clair" aria-labelledby="t-appel">
      <Apparait className="st-tete ac-appel">
        <Titre id="t-appel" coupe="dès">{titre}</Titre>
        <div>
          <p className="st-texte">{texte}</p>
          <div className="ac-appel-boutons">
            <Bouton href={boutonPrincipal.href}>{boutonPrincipal.libelle}</Bouton>
            <Bouton variante="lien" href={boutonSecondaire.href}>{boutonSecondaire.libelle}</Bouton>
          </div>
        </div>
      </Apparait>
    </Section>
  );
}
