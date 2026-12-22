"use client";

import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import Money from "@/components/common/Money";
import Bouton from "@/components/site/Bouton";
import { BOUTIQUES, DOSSIER } from "@/components/site/ecrans/calculs";
import CadreTelephone from "@/components/site/ecrans/CadreTelephone";
import EcranPatron from "@/components/site/ecrans/EcranPatron";
import EcranVente from "@/components/site/ecrans/EcranVente";
import { APPEL_FINAL, CHAMP_ENSEIGNE, CHAPITRES, DEMO, ETAPES, HERO } from "@/content/site/accueil";
import { PLANS, type Plan } from "@/lib/payments/plans";
import Cadre from "../kit/Cadre";
import { useAvenue, useProgression } from "../kit/contexte";
import { Etape, Parcours, Surface } from "../kit/Parcours";
import * as P from "./places";
import { PARCOURS } from "./plans";
import Repere from "./Repere";
import TelephoneClavier from "./TelephoneClavier";
import "../kit/surfaces.css";
import "./accueil.css";

const ANCRES = [
  ...CHAPITRES.map((c) => ({ id: c.id, u: c.numero + 0.02 })),
  { id: "packs", u: 9.02 },
  { id: "pricing", u: 9.02 },
  { id: "comparer", u: 9.02 },
  { id: "comment", u: 11.02 },
];
const [C0, C1, C2, C3, C4, C5, C6, C7, C8] = CHAPITRES;
const Exemple = () => <span className="m-exemple">{DEMO.mention}</span>;

function Banderole({ niveau: N, lignes, fond, ombre }: { niveau: "h1" | "h2"; lignes: { texte: string; t: string; c: string }[]; fond?: string; ombre?: string }) {
  return (
    <N className="m-banderole-toile" style={{ "--m-fond": fond, "--o": ombre } as CSSProperties}>
      {lignes.map((l) => (
        <span key={l.texte} style={{ "--t": l.t, "--c": l.c } as CSSProperties}>
          {l.texte}{" "}
        </span>
      ))}
    </N>
  );
}

function Avenue() {
  return (
    <Etape u={0} id={C0.id} affiche="avenue" alt={C0.alt} priorite aria-label={C0.repere} className="ac-ouverture">
      <Surface large={P.BANDEROLE} haut={P.BANDEROLE_M} de={-1} a={0.72} repos={0} className="m-banderole">
        <Banderole niveau="h1" lignes={[{ texte: "Voyez clair", t: "16cqw", c: "#124a99" }, { texte: "dans votre commerce", t: "10.2cqw", c: "#a8261a" }]} />
      </Surface>
      <Surface large={P.ACCUEIL} haut={P.ACCUEIL_M} de={-1} a={0.7} repos={0} className="m-ardoise">
        <p className="ac-accroche">{C0.texte}</p>
        <div className="ac-actions">
          <Bouton href={HERO.boutonPrincipal.href}>{HERO.boutonPrincipal.libelle}</Bouton>
          <Bouton href="#la-vente" variante="lien">
            {HERO.boutonSecondaire.libelle}
          </Bouton>
        </div>
      </Surface>
    </Etape>
  );
}

/** Une vente au comptoir : le téléphone joue avec le défilement, ou sous le doigt du visiteur. */
function VenteEtStock() {
  const { trois, avec } = useAvenue();
  const k = useProgression(1.02, 1.55);
  const passee = useProgression(1.71, 1.73) === 1;
  const [geste, setGeste] = useState<number | null>(null);
  const [essai, setEssai] = useState(0);
  const vendu = geste ?? (trois && k > 0.7 ? 0 : null);
  useEffect(() => avec((m) => m.vendre(vendu)), [avec, vendu, trois]);
  const articles = DEMO.vente.articles;

  return (
    <>
      <Etape u={1} id={C1.id} affiche="vente" alt={C1.alt} aria-labelledby="t-vente">
        <Surface large={P.VENTE} haut={P.VENTE_M} de={0.93} a={1.7} aHaut={1.24} className="m-ardoise">
          <h2 id="t-vente" className="m-titre">{C1.titre}</h2>
          <p className="ac-suite">{C1.texte}</p>
          <p className="m-note">{C1.note}</p>
        </Surface>
        <Surface large={P.TEL_VENTE} haut={P.TEL_VENTE_M} de={0.93} a={1.7} deHaut={1.3} repos={1.4} className="ac-telephone">
          <TelephoneClavier>
            {(tenu) => (
              <CadreTelephone hauteur="38rem">
                <EcranVente
                  key={essai}
                  {...(trois ? { progression: tenu || passee ? 0 : k } : { lecture: false })}
                  devise="CDF"
                  onValider={(a: { code: string }) => setGeste(articles.findIndex((x) => x.code === a.code))}
                />
              </CadreTelephone>
            )}
          </TelephoneClavier>
        </Surface>
      </Etape>

      <Etape u={2} id={C2.id} affiche="stock" alt={C2.alt} aria-labelledby="t-stock">
        <Surface large={P.STOCK} haut={P.STOCK_M} de={1.95} a={2.68} className="m-planche ac-peint ac-stock">
          <h2 id="t-stock" className="m-titre">{C2.titre}</h2>
          <p className="ac-suite">{C2.texte}</p>
          <p className="m-note">{C2.note}</p>
          {geste !== null && (
            <Bouton
              variante="lien"
              onClick={() => {
                setGeste(null);
                setEssai((n) => n + 1);
              }}
            >
              Remettre l&apos;article en rayon
            </Bouton>
          )}
        </Surface>
        {articles.map((a, i) => (
          <Surface key={a.nom} large={P.ETIQUETTES[i]} haut={P.ETIQUETTES_M[i]} de={1.9} a={2.7} className="m-kraft ac-etiquette">
            <p>{a.nom}</p>
            <p className="ac-reste">
              {vendu === i && <s>{a.stock}</s>} <b>{a.stock - (vendu === i ? 1 : 0)}</b> <span>en stock</span>
            </p>
            {i === 0 && <Exemple />}
          </Surface>
        ))}
        <p className="sr-only" role="status">
          {geste !== null ? `${C1.retour} ${C2.retour}` : ""}
        </p>
      </Etape>
    </>
  );
}

function Patron() {
  const { trois } = useAvenue();
  const k = useProgression(3, 3.5);
  // Avant d'arriver au taxi, la demande est déjà prête : la touche Tab trouve ses boutons.
  const arrivee = useProgression(2.88, 2.9) === 1;
  const [reponse, setReponse] = useState<"oui" | "non" | null>(null);
  return (
    <Etape u={3} id={C3.id} affiche="taxi" alt={C3.alt} aria-labelledby="t-patron">
      <Surface large={P.TAXI_BANDE} haut={P.TAXI_BANDE_M} de={2.93} a={3.68} className="ac-pare-brise">
        <h2 id="t-patron" className="m-titre">{C3.titre}</h2>
      </Surface>
      <Surface large={P.TAXI_TEXTE} haut={P.TAXI_TEXTE_M} de={2.95} a={3.68} aHaut={3.22} className="m-papier">
        <p>{C3.texte}</p>
        <p className="m-note" role="status">{reponse ? C3.retour : C3.note}</p>
      </Surface>
      <Surface large={P.TEL_PATRON} haut={P.TEL_PATRON_M} de={2.93} a={3.68} deHaut={3.28} repos={3.35} className="ac-telephone">
        <TelephoneClavier>
          {(tenu) => (
            <CadreTelephone hauteur="38rem" heure="17:20">
              <EcranPatron {...(trois ? { progression: tenu || !arrivee ? 1 : k } : { lecture: true })} onApprouver={() => setReponse("oui")} onRefuser={() => setReponse("non")} />
            </CadreTelephone>
          )}
        </TelephoneClavier>
      </Surface>
    </Etape>
  );
}

function Soir() {
  const [devise, setDevise] = useState<"CDF" | "USD">("CDF");
  const jour = devise === "CDF" ? DEMO.soir.cdf : DEMO.soir.usd;
  return (
    <Etape u={4.3} id={C4.id} affiche="soir" alt={C4.alt} aria-labelledby="t-soir">
      <Surface large={P.RIDEAU} haut={P.RIDEAU_M} de={3.97} a={4.76} repos={4.3} className="ac-rideau">
        <div className="ac-rideau-texte">
          <h2 id="t-soir" className="m-titre">{C4.titre}</h2>
          <p className="ac-suite">{C4.texte}</p>
          <div className="ac-devises" role="group" aria-label={C4.geste}>
            {(["CDF", "USD"] as const).map((d) => (
              <button key={d} type="button" aria-pressed={devise === d} onClick={() => setDevise(d)}>
                {d === "CDF" ? "Francs" : "Dollars"}
              </button>
            ))}
          </div>
          <p className="m-note">{C4.retour}</p>
        </div>
        <dl className="ac-bilan" aria-live="polite">
          {([["Ventes", jour.ventes], ["Dépenses approuvées", jour.depenses], ["Reste", jour.reste]] as const).map(([nom, n]) => (
            <div key={nom}>
              <dt>{nom}</dt>
              <dd><Money amount={n} currency={devise} /></dd>
            </div>
          ))}
          <p className="m-note"><Exemple /> {C4.note}</p>
        </dl>
      </Surface>
    </Etape>
  );
}

function Toits() {
  const [choisie, setChoisie] = useState(0);
  const b = BOUTIQUES[choisie];
  return (
    <Etape u={5.3} id={C5.id} affiche="toits" alt={C5.alt} aria-labelledby="t-toits">
      <Surface large={P.TOITS} haut={P.TOITS_M} de={4.92} a={5.72} repos={5.4} className="m-planche ac-toits">
        <h2 id="t-toits" className="m-titre">{C5.titre}</h2>
        <p className="ac-suite">{C5.texte}</p>
        <div className="ac-ventes" aria-live="polite">
          <p>{b.nom}</p>
          <p><strong><Money amount={b.montant} currency="CDF" /></strong> {b.ventes} ventes aujourd&apos;hui <Exemple /></p>
        </div>
      </Surface>
      {DEMO.boutiques.map((x, i) => (
        <Surface key={x.nom} large={P.PANCARTES[i]} haut={P.PANCARTES_M[i]} de={4.9 + 0.08 * i} a={5.72} repos={5.45} className="ac-pancarte">
          <button type="button" aria-pressed={i === choisie} onClick={() => setChoisie(i)}>
            {x.nom}
          </button>
        </Surface>
      ))}
    </Etape>
  );
}

function Dossier() {
  return (
    <Etape u={6.3} id={C6.id} affiche="dossier" alt={C6.alt} aria-labelledby="t-dossier">
      <Surface large={P.DOSSIER} haut={P.DOSSIER_M} de={5.78} a={6.71} repos={6.4} className="m-kraft ac-dossier">
        <h2 id="t-dossier" className="m-titre">{C6.titre}</h2>
        <p className="ac-suite">{C6.texte}</p>
        <div className="m-papier ac-releve">
          <dl>
            {([["Ventes du mois", DOSSIER.ca], ["Marge", DOSSIER.marge], ["Ce que vous pouvez rembourser par mois", DOSSIER.capacite]] as const).map(([nom, n]) => (
              <div key={nom}>
                <dt>{nom}</dt>
                <dd><Money amount={n} currency="CDF" /></dd>
              </div>
            ))}
          </dl>
          <Exemple />
        </div>
        <p className="m-note">{C6.note}</p>
      </Surface>
    </Etape>
  );
}

function Conseiller() {
  const [q, setQ] = useState(0);
  return (
    <Etape u={7} id={C7.id} affiche="conseiller" alt={C7.alt} aria-labelledby="t-conseiller">
      <Surface large={P.CONSEILLER} haut={P.CONSEILLER_M} de={6.8} a={7.7} repos={7.3} className="ac-voilage">
        <h2 id="t-conseiller" className="m-titre">{C7.titre}</h2>
        <p className="ac-suite">{C7.texte}</p>
        <div role="group" aria-label={C7.geste} className="ac-questions">
          {DEMO.conseiller.map((x, i) => (
            <button key={x.question} type="button" aria-pressed={q === i} onClick={() => setQ(i)}>
              {x.question}
            </button>
          ))}
        </div>
        <p className="ac-reponse" aria-live="polite"><Exemple /> {DEMO.conseiller[q].reponse}</p>
        <p className="m-note">{C7.note}</p>
      </Surface>
    </Etape>
  );
}

/** Le nom reste dans la mémoire de la page : ni enregistré, ni envoyé, ni mis dans l'adresse. */
function VotreEnseigne() {
  const { trois, avec } = useAvenue();
  const [nom, setNom] = useState("");
  const [allumee, setAllumee] = useState(false);
  useEffect(() => avec((m) => m.ecrire(nom)), [avec, nom, trois]);
  useEffect(() => avec((m) => m.allumer(allumee)), [avec, allumee, trois]);
  return (
    <Etape u={8} id={C8.id} affiche="enseigne" alt={C8.alt} aria-labelledby="t-enseigne">
      {!trois && (
        <p className={`ac-enseigne-fixe${allumee ? " ac-enseigne-fixe--allumee" : ""}`} aria-hidden="true">
          {nom || CHAMP_ENSEIGNE.libelle}
        </p>
      )}
      <Surface large={P.ENSEIGNE} haut={P.ENSEIGNE_M} de={7.94} a={8.7} repos={8.3} className="m-ardoise ac-atelier">
        <h2 id="t-enseigne" className="m-titre">{C8.titre}</h2>
        <form
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            if (nom.trim()) setAllumee(true);
          }}
        >
          <label htmlFor="nom-enseigne">{CHAMP_ENSEIGNE.libelle}</label>
          <div className="ac-champ">
            {/* Pas d'attribut name : le navigateur n'a rien à envoyer. */}
            <input
              id="nom-enseigne"
              type="text"
              value={nom}
              maxLength={CHAMP_ENSEIGNE.longueurMax}
              placeholder={CHAMP_ENSEIGNE.exemple}
              aria-describedby="note-enseigne"
              onChange={(e) => {
                setNom(e.target.value);
                if (!e.target.value.trim()) setAllumee(false);
              }}
            />
            {allumee ? <Bouton href="/signup">Créer mon compte</Bouton> : <Bouton type="submit">{C8.geste}</Bouton>}
          </div>
        </form>
        <p id="note-enseigne" className="m-note" role="status">{allumee ? `${C8.retour} ` : ""}{C8.note}</p>
      </Surface>
    </Etape>
  );
}

const PACKS: { cle: Plan; fond: string; phrase: string }[] = [
  { cle: "STARTER", fond: "#1d6b45", phrase: "Pour tenir une boutique." },
  { cle: "BUSINESS", fond: "#a8261a", phrase: "Pour suivre plusieurs boutiques." },
  { cle: "PREMIUM", fond: "#124a99", phrase: "Pour être conseillé sur vos chiffres." },
];

/** Sans 3D, les anciens liens /#packs et /#comparer arrivent aussi aux prix. */
function AncresPrix() {
  const { trois } = useAvenue();
  return trois ? null : ["packs", "comparer"].map((id) => <span key={id} id={id} className="ac-ancre" />);
}

function Prix() {
  return (
    <Etape u={9} id="pricing" affiche="prix" alt="Au bout de l'avenue, un grand mur peint porte les prix des trois packs." aria-label="Packs et prix" className="ac-prix-etape">
      <AncresPrix />
      {PACKS.map(({ cle, fond, phrase }, i) => (
        <Surface key={cle} large={P.PACKS[i]} haut={P.PACKS_M[i]} de={8.92} a={10.72} deHaut={8.92 + i * 0.6} aHaut={9.52 + i * 0.6} repos={9.2 + i * 0.6} className="ac-pack">
          <div className="m-planche" style={{ "--m-fond": fond } as CSSProperties}>
            <h2 className="ac-pack-nom">{PLANS[cle].name}</h2>
            <p className="ac-pack-prix">
              <strong>{PLANS[cle].annualUsd} $</strong> <span>pour 12 mois</span>
            </p>
            <p className="ac-pack-phrase">{phrase}</p>
            <ul>
              {PLANS[cle].features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <div className="ac-actions">
              <Bouton href={`/signup?plan=${cle}`} compact>Choisir {PLANS[cle].name}</Bouton>
              <Bouton href="/packs#comparer" variante="lien" compact>Comparer les packs</Bouton>
            </div>
          </div>
        </Surface>
      ))}
    </Etape>
  );
}

function Etapes() {
  return (
    <Etape u={11} id="comment" affiche="prix" alt="Le même mur, plus loin : les quatre étapes pour commencer y sont peintes." aria-labelledby="t-etapes">
      <Surface large={P.ETAPES} haut={P.ETAPES_M} de={10.88} a={12} repos={11.2} className="ac-etapes">
        <h2 id="t-etapes" className="m-titre">{ETAPES.titre}</h2>
        <ol>
          {ETAPES.liste.map((e, i) => (
            <li key={e.titre}>
              <span aria-hidden="true" className="ac-etape-no">{i + 1}</span>
              <h3>{e.titre}</h3>
              <p>{e.texte}</p>
            </li>
          ))}
        </ol>
        <Bouton href={ETAPES.lien.href} variante="lien">{ETAPES.lien.libelle}</Bouton>
      </Surface>
    </Etape>
  );
}

function Fin() {
  return (
    <Etape u={13} affiche="avenue-nuit" alt="L'avenue de nuit, toutes les boutiques éclairées." aria-label="Commencer" className="ac-ouverture">
      <Surface large={P.FIN} haut={P.FIN_M} de={12.9} a={14} repos={13.3} className="m-banderole">
        <Banderole niveau="h2" fond="#f0b429" ombre="#fff0c4" lignes={[{ texte: "Voyez clair dès", t: "11.4cqw", c: "#8f1f14" }, { texte: "vos prochaines ventes", t: "11cqw", c: "#143a78" }]} />
      </Surface>
      <Surface large={P.FIN_TEXTE} haut={P.FIN_TEXTE_M} de={12.9} a={14} repos={13.3} className="m-ardoise">
        <p className="ac-accroche">{APPEL_FINAL.texte}</p>
        <div className="ac-actions">
          <Bouton href={APPEL_FINAL.boutonPrincipal.href}>{APPEL_FINAL.boutonPrincipal.libelle}</Bouton>
          <Bouton href={APPEL_FINAL.boutonSecondaire.href} variante="lien">{APPEL_FINAL.boutonSecondaire.libelle}</Bouton>
        </div>
      </Surface>
    </Etape>
  );
}

/** L'accueil : l'avenue de bout en bout. `children` (rendu par le serveur) est le mur des questions et du webinaire. */
export default function Accueil({ children }: { children?: ReactNode }) {
  const [nuit, setNuit] = useState<boolean | null>(null);
  const basculer = useCallback(() => setNuit((v) => !v), []);
  return (
    <Cadre parcours={PARCOURS}>
      <Heure nuit={nuit} />
      <Parcours de={0} a={11.6} ecrans={1.35} ancres={ANCRES}>
        <Avenue />
        <VenteEtStock />
        <Patron />
        <Soir />
        <Toits />
        <Dossier />
        <Conseiller />
        <VotreEnseigne />
        <Prix />
        <Etapes />
        <Repere nuit={nuit} onNuit={basculer} />
      </Parcours>
      <div className="ac-mur">{children}</div>
      <Parcours de={13} a={13.6} ecrans={1}>
        <Fin />
      </Parcours>
    </Cadre>
  );
}

function Heure({ nuit }: { nuit: boolean | null }) {
  const { trois, avec } = useAvenue();
  useEffect(() => avec((m) => m.regler(nuit === null ? null : nuit ? 1 : 0)), [avec, nuit, trois]);
  return null;
}
