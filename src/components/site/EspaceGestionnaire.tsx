"use client";

import { useRef } from "react";
import PlatformLoginForm from "@/components/platform/PlatformLoginForm";
import { PIED_DE_PAGE } from "@/content/site/commun";
import { CloseLineIcon } from "@/icons";
import styles from "./PiedDePage.module.css";

const { libelle, texte, fermer } = PIED_DE_PAGE.gestionnaire;

/** L'accès des gestionnaires de la plateforme, dans une petite fenêtre. */
export default function EspaceGestionnaire() {
  const fenetre = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={styles.lien} aria-haspopup="dialog" onClick={() => fenetre.current?.showModal()}>
        {libelle}
      </button>
      <dialog
        ref={fenetre}
        className={`m-papier ${styles.fenetre}`}
        aria-labelledby="t-gestionnaire"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <button type="button" className={`st-menu-icone ${styles.fermer}`} aria-label={fermer} onClick={() => fenetre.current?.close()}>
          <CloseLineIcon aria-hidden="true" />
        </button>
        <h2 id="t-gestionnaire" className="st-titre st-titre--3">{libelle}</h2>
        <p>{texte}</p>
        <PlatformLoginForm tone="site" />
      </dialog>
    </>
  );
}
