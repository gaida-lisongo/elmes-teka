"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MENU } from "@/content/site/commun";
import { CloseLineIcon, ListIcon } from "@/icons";
import Bouton from "./Bouton";
import LogoAnime from "./LogoAnime";

const LIENS = [...MENU.liens, { libelle: "Se connecter", href: MENU.connexion.href }];

export default function Menu() {
  const pathname = usePathname();
  const [ouvert, setOuvert] = useState(false);
  const panneau = useRef<HTMLDialogElement>(null);

  const actif = (href: string) =>
    !href.includes("#") && (href === "/" ? pathname === "/" : pathname?.startsWith(href))
      ? ("page" as const)
      : undefined;

  const fermer = () => setOuvert(false);

  // <dialog> en mode modal : Échap, focus retenu puis rendu au bouton, reste de la page inerte.
  useEffect(() => {
    const dialogue = panneau.current;
    if (!ouvert || !dialogue) return;
    dialogue.showModal();
    const racine = document.documentElement;
    const avant = racine.style.overflow;
    racine.style.overflow = "hidden";
    // Passage en affichage ordinateur : le menu mobile n'a plus lieu d'être.
    const large = window.matchMedia("(min-width: 1024px)");
    const surLargeur = () => large.matches && setOuvert(false);
    large.addEventListener("change", surLargeur);
    return () => {
      large.removeEventListener("change", surLargeur);
      racine.style.overflow = avant;
      dialogue.close();
    };
  }, [ouvert]);

  const logo = (
    <Link href="/" aria-label="ELMES-TEKA, accueil" className="inline-flex min-h-11 shrink-0 items-center" onClick={fermer}>
      <LogoAnime variante="menu" ton="blanc" className="h-7 sm:h-8" />
    </Link>
  );

  return (
    <header className="st-menu">
      <div className="st-conteneur flex h-full items-center justify-between gap-2">
        {logo}

        <nav aria-label="Navigation principale" className="hidden items-center gap-1 lg:flex xl:gap-3">
          {LIENS.map((lien) => (
            <Link
              key={lien.href}
              href={lien.href}
              aria-current={actif(lien.href)}
              // Entre 1024 et 1279 px la place manque : le logo mène déjà à l'accueil.
              className={`st-menu-lien${lien.href === "/" ? " !hidden xl:!inline-flex" : ""}`}
            >
              {lien.libelle}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Bouton href="/signup" compact>
            <span className="sm:hidden">S&apos;inscrire</span>
            <span className="hidden sm:inline">Créer mon compte</span>
          </Bouton>
          <button
            type="button"
            className="st-menu-icone lg:hidden"
            aria-label="Ouvrir le menu"
            aria-haspopup="dialog"
            aria-expanded={ouvert}
            onClick={() => setOuvert(true)}
          >
            <ListIcon aria-hidden="true" />
          </button>
        </div>
      </div>

      <dialog ref={panneau} className="st-menu-panneau" aria-label="Menu" onClose={fermer}>
        <div className="st-conteneur flex h-[4.5rem] items-center justify-between gap-2">
          {logo}
          <button type="button" className="st-menu-icone" aria-label="Fermer le menu" onClick={fermer}>
            <CloseLineIcon aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="Menu principal" className="st-conteneur flex flex-col pb-10">
          {LIENS.map((lien) => (
            <Link key={lien.href} href={lien.href} aria-current={actif(lien.href)} className="st-menu-lien" onClick={fermer}>
              {lien.libelle}
            </Link>
          ))}
          <Bouton href="/signup" className="mt-6" onClick={fermer}>
            Créer mon compte
          </Bouton>
        </nav>
      </dialog>
    </header>
  );
}
