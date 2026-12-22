import Link from "next/link";
import { PIED_DE_PAGE } from "@/content/site/commun";
import { CONTACT } from "@/content/site/contact";
import { elmesWhatsapp, whatsappLink } from "@/lib/events/constants";
import EspaceGestionnaire from "./EspaceGestionnaire";
import LogoAnime from "./LogoAnime";
import styles from "./PiedDePage.module.css";
import sol from "./sol.module.css";
import "./avenue/kit/surfaces.css";

/** Le sol de l'avenue : la page finit dans la rue, et la rue continue ici. */
export default function PiedDePage() {
  const whatsapp = elmesWhatsapp();
  return (
    <footer className={`${sol.sol} ${styles.pied}`}>
      <div className={`st-conteneur ${styles.contenu}`}>
        <div className={styles.haut}>
          <Link href="/" aria-label="ELMES-TEKA, accueil" className={styles.enseigne}>
            <span className={`m-planche ${styles.planche}`}>
              <LogoAnime ton="blanc" className="h-9" />
            </span>
          </Link>
          <p className={styles.phrase}>{PIED_DE_PAGE.phrase}</p>
          <div className={styles.joindre}>
            {whatsapp && (
              <a href={whatsappLink(whatsapp, CONTACT.whatsapp.message)} target="_blank" rel="noopener noreferrer" className={styles.lien}>
                {CONTACT.whatsapp.libelle}
              </a>
            )}
            <a href={CONTACT.telephone.href} className={styles.lien}>{CONTACT.telephone.affiche}</a>
          </div>
        </div>

        <nav aria-label="Pied de page" className={styles.liens}>
          {PIED_DE_PAGE.liens.map((lien) => (
            <Link key={lien.href} href={lien.href} className={styles.lien}>{lien.libelle}</Link>
          ))}
        </nav>

        <div className={styles.fin}>
          <span>{PIED_DE_PAGE.droits}</span>
          <span>{PIED_DE_PAGE.origine}</span>
          <EspaceGestionnaire />
        </div>
      </div>
    </footer>
  );
}
