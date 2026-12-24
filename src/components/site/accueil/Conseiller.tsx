"use client";

import { useState } from "react";
import Echange from "../smart/Echange";

type Props = { libelle: string; exemple: string; questions: { question: string; reponse: string }[] };

/** Le visiteur choisit une question et lit un exemple de réponse. */
export default function Conseiller({ libelle, exemple, questions }: Props) {
  const [choix, setChoix] = useState(0);
  return (
    <div className="ac-conseiller">
      <div role="group" aria-label={libelle} className="ac-questions">
        {questions.map(({ question }, i) => (
          <button key={question} type="button" aria-pressed={i === choix} onClick={() => setChoix(i)}>
            {question}
          </button>
        ))}
      </div>
      <div className="ac-reponse" aria-live="polite">
        <span className="st-exemple">{exemple}</span>
        <Echange cle={choix}>{questions[choix].reponse}</Echange>
      </div>
    </div>
  );
}
