import Image from "next/image";
import type { ReactNode } from "react";

export type Photo = { src: string; alt: string; /** object-position, si le sujet n'est pas au centre. */ cadrage?: string; /** Agrandit la photo depuis son bas : remonte un visage que le texte couvrirait (1.5 par exemple). */ zoom?: number };

type Props = {
  photo: Photo;
  /** Icône de src/icons, dans la pastille orange. */
  icone?: ReactNode;
  titre: string;
  children?: ReactNode;
  id?: string;
  sizes?: string;
  className?: string;
};

/** Haute carte photo : pastille en haut à droite, texte posé sur le bas assombri. */
export default function CartePhoto({ photo, icone, titre, children, id, sizes = "(min-width: 64rem) 26rem, 100vw", className = "" }: Props) {
  return (
    <article id={id} className={`st-photo ${className}`.trim()}>
      <Image src={photo.src} alt={photo.alt} fill sizes={sizes} style={{ objectPosition: photo.cadrage, ...(photo.zoom && { scale: photo.zoom, transformOrigin: "50% 100%" }) }} />
      {icone && <span className="st-pastille" aria-hidden="true">{icone}</span>}
      <div className="st-photo-texte">
        <h3 className="st-titre st-titre--3">{titre}</h3>
        {children}
      </div>
    </article>
  );
}
