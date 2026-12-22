import type { Metadata } from "next";
import Packs from "@/components/site/avenue/packs/Packs";
import Promos from "@/components/site/packs/Promos";
import QuestionsPrix from "@/components/site/packs/QuestionsPrix";
import Registre from "@/components/site/packs/Registre";
import { SEO } from "@/content/site/commun";
import { PACKS_NOTES } from "@/content/site/packs";

// Même cache que l'accueil : codes promo publics rafraîchis toutes les 5 minutes.
export const revalidate = 300;

export const metadata: Metadata = SEO.packs;

export default function PacksPage() {
  return (
    <Packs>
      <Promos />

      <section id="comparer" className="cp-section" aria-labelledby="comparer-titre">
        <div className="m-planche cp-planche">
          <h2 id="comparer-titre" className="m-titre cp-titre">Comparer les packs</h2>
          <p className="cp-chapeau">Repérez ce dont votre commerce a besoin, puis choisissez le pack qui le contient.</p>
        </div>
        <Registre />
      </section>

      <section className="cp-section cp-bas" aria-labelledby="questions-titre">
        <div>
          <div className="m-planche cp-planche">
            <h2 id="questions-titre" className="m-titre cp-titre">Questions sur les prix</h2>
          </div>
          <QuestionsPrix />
        </div>
        <ul className="m-papier cp-ticket" aria-label="À savoir">
          {PACKS_NOTES.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </section>
    </Packs>
  );
}
