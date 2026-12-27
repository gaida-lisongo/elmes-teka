import type { ReactNode } from "react";
import { formatEventTime } from "@/lib/events/constants";
import { morceauxDate } from "./dates";

/** Le jour en très grand, puis le mois, l'heure et ce qu'on ajoute dessous. */
export default function GrandeDate({ iso, children }: { iso: string; children?: ReactNode }) {
  const date = morceauxDate(iso);
  return (
    <div className="wb-date">
      <span className="wb-jour" aria-hidden="true">{date.jour}</span>
      <div>
        <p className="wb-quand">
          <time dateTime={iso}>
            <span className="sr-only">{date.jour} </span>
            {date.mois} {date.annee}
            <br />
            <span className="wb-heure">{date.semaine} à {formatEventTime(iso)}</span>
          </time>
        </p>
        {children}
      </div>
    </div>
  );
}
