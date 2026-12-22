import { ETAPES, FAQ } from "@/content/site/accueil";
import { ChevronDownIcon } from "@/icons";

/* Réponses reprises de textes déjà publiés (accueil.ts et ancienne section des prix). */
const QUESTIONS = [
  {
    q: "Qu’est-ce qu’un exercice ?",
    a: "Un exercice est une période de 12 mois, votre année de gestion. Le prix se paie une fois par exercice, pas chaque mois.",
  },
  { q: "Comment payer ?", a: ETAPES.liste[1].texte },
  {
    q: "Et si j’ai un code promo ?",
    a: "Les codes promo et les avantages de parrainage s’appliquent à l’activation de votre exercice.",
  },
  ...FAQ.liste.filter((item) => item.q === "Puis-je changer de pack plus tard ?"),
];

export default function QuestionsPrix() {
  return (
    <div className="cp-questions">
      {QUESTIONS.map(({ q, a }) => (
        <details key={q} className="m-papier">
          <summary>
            {q}
            <ChevronDownIcon aria-hidden="true" />
          </summary>
          <p>{a}</p>
        </details>
      ))}
    </div>
  );
}
