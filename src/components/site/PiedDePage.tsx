import Image from "next/image";
import Link from "next/link";
import { PIED_DE_PAGE } from "@/content/site/commun";
import { CONTACT } from "@/content/site/contact";
import { elmesWhatsapp, whatsappLink } from "@/lib/events/constants";
import Bouton from "./Bouton";
import EspaceGestionnaire from "./EspaceGestionnaire";
import styles from "./PiedDePage.module.css";

export default function PiedDePage() {
  const whatsapp = elmesWhatsapp();
  return (
    <footer className={`st-section--nuit ${styles.pied}`}>
      <div className="st-conteneur">
        <p className={styles.phrase}>{PIED_DE_PAGE.phrase}</p>

        <div className={styles.milieu}>
          <div className={styles.joindre}>
            {whatsapp && (
              <Bouton variante="nuit" href={whatsappLink(whatsapp, CONTACT.whatsapp.message)} target="_blank" rel="noopener noreferrer">
                {CONTACT.whatsapp.libelle}
              </Bouton>
            )}
            <a href={CONTACT.telephone.href} className={`${styles.lien} ${styles.telephone}`}>{CONTACT.telephone.affiche}</a>
          </div>
          <nav aria-label="Pied de page" className={styles.liens}>
            {PIED_DE_PAGE.liens.map((lien) => (
              <Link key={lien.href} href={lien.href} className={styles.lien}>{lien.libelle}</Link>
            ))}
          </nav>
        </div>

        <div className={styles.fin}>
          <Link href="/" aria-label="ELMES-TEKA, accueil" className={styles.lien}>
            <Image src="/images/logo/logo-horizontal-blanc.svg" alt="" width={1500} height={400} unoptimized className="st-logo" />
          </Link>
          <span>{PIED_DE_PAGE.droits}</span>
          <span>{PIED_DE_PAGE.origine}</span>
          <EspaceGestionnaire />
        </div>
      </div>
    </footer>
  );
}
