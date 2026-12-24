import Image from "next/image";
import type { ReactNode } from "react";
import type { Photo } from "./CartePhoto";

/** Une vue du `PanneauDecale` : la photo dépasse du panneau, la légende est écrite dessus. */
export default function VuePhoto({ photo, large = false, children }: { photo: Photo; /** Photo 4:3 (sinon 3:4). */ large?: boolean; children: ReactNode }) {
  return (
    <figure className={`st-vue${large ? " st-vue--large" : ""}`}>
      <div className="st-vue-photo">
        <Image src={photo.src} alt={photo.alt} fill sizes={large ? "(min-width: 64rem) 35rem, 80vw" : "(min-width: 64rem) 20rem, 80vw"} style={{ objectPosition: photo.cadrage }} />
      </div>
      <figcaption>{children}</figcaption>
    </figure>
  );
}
