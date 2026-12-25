import Image from "next/image";
import type { CSSProperties } from "react";
import { CADRAGES, CAPTURE, CAPTURES_AUTRES } from "@/content/site/guide";

/** Capture de l'application : entière sur grand écran, cadrée sur l'essentiel sur téléphone. */
export default function Ecran({ id, src, alt }: { id: string; src: string; alt: string }) {
  const { largeur, hauteur } = CAPTURES_AUTRES[id] ?? CAPTURE;
  const [x, y, l, h] = CADRAGES[id] ?? [0, 0, largeur, hauteur];
  const zoom = largeur / l;
  const style = {
    "--forme": `${largeur} / ${hauteur}`,
    "--forme-tel": `${l} / ${h}`,
    "--zoom": `${zoom * 100}%`,
    "--gauche": `${(-x / l) * 100}%`,
    "--haut": `${(-y / l) * 100}%`,
  } as CSSProperties;
  return (
    <figure className="gd-ecran" style={style}>
      <a href={src} target="_blank" rel="noopener noreferrer">
        <span className="gd-ecran-cadre">
          <Image src={src} alt={alt} width={largeur} height={hauteur} sizes={`(min-width: 48rem) 58rem, ${Math.round(zoom * 92)}vw`} />
        </span>
        <span className="gd-ecran-lien">Voir l&apos;écran en grand<span className="sr-only"> (nouvel onglet)</span></span>
      </a>
    </figure>
  );
}
