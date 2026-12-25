import { A_PROPOS } from "@/content/site/a-propos";
import { phrases } from "../guide/texte";
import Section from "../Section";
import Apparait from "../smart/Apparait";
import Titre from "../Titre";
import Avancement from "./Avancement";
import { DESSINS } from "./Dessins";

const { titre, coupe, chapitres } = A_PROPOS.histoire;

/** Six chapitres dans une seule bande, qui s'éclaircit de la nuit au jour. */
export default function Histoire() {
  return (
    <Section id="histoire" aria-labelledby="t-histoire" className="ap-histoire">
      <Titre id="t-histoire" coupe={coupe}>{titre}</Titre>
      <div className="ap-recit">
        <Avancement titres={chapitres.map((c) => c.titre)} />
        <ol className="ap-bande">
          {chapitres.map((c, i) => {
            const Dessin = DESSINS[i];
            return (
              <li key={c.titre} id={`chapitre-${i + 1}`} className="ap-chapitre">
                <Apparait className="ap-dessin"><Dessin /></Apparait>
                <Apparait retard={0.08} className="ap-chapitre-texte">
                  <span className="ap-no" aria-hidden="true">{i + 1}</span>
                  <h3 className="st-titre st-titre--2">{c.titre}</h3>
                  {phrases(c.texte.replace("80 dollars", "80\u00a0dollars")).map((p) => <p key={p}>{p}</p>)}
                </Apparait>
              </li>
            );
          })}
        </ol>
      </div>
    </Section>
  );
}
