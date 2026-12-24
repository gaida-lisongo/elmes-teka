import { ETAPES } from "@/content/site/webinaires";
import type { EventFormat } from "@/lib/events/enums";
import Section from "../Section";
import Apparait from "../smart/Apparait";
import Titre from "../Titre";
import { insecables } from "./dates";

/** Les trois étapes pour participer, selon le format de l'événement. */
export default function Etapes({ format, fond = "nuit", children }: { format: EventFormat; fond?: "nuit" | "clair"; children?: React.ReactNode }) {
  const { titre, coupe, points } = ETAPES[format];
  return (
    <Section fond={fond} aria-labelledby="t-etapes">
      <Apparait><Titre id="t-etapes" coupe={coupe}>{titre}</Titre></Apparait>
      <ol className="wb-etapes">
        {points.map((point, i) => (
          <li key={point.titre}>
            <Apparait retard={i * 0.09}>
              <span className="wb-etape-no" aria-hidden="true">{i + 1}</span>
              <h3 className="st-titre st-titre--3">{point.titre}</h3>
              <p>{insecables(point.texte)}</p>
            </Apparait>
          </li>
        ))}
      </ol>
      {children}
    </Section>
  );
}
