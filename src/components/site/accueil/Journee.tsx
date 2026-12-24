"use client";

import Image from "next/image";
import { useState } from "react";
import Money from "@/components/common/Money";
import { CheckLineIcon, CloseLineIcon } from "@/icons";
import CadreTelephone from "../ecrans/CadreTelephone";
import Bascule from "../smart/Bascule";
import Echange from "../smart/Echange";

type Devise = "CDF" | "USD";
type Compte = { ventes: number; depenses: number };
type Props = {
  exemple: string;
  /** La journée sans la dépense à valider. */
  comptes: Record<Devise, Compte>;
  depense: { motif: string; montant: number; vendeur: string };
  textes: { devise: string; reponse: string; attente: string };
};

const DEVISES = [
  { cle: "CDF", nom: "Francs" },
  { cle: "USD", nom: "Dollars" },
] as const;

/** L'écran du patron, à essayer : la dépense approuvée entre dans le compte du soir, la dépense refusée n'y entre pas. */
export default function Journee({ exemple, comptes, depense, textes }: Props) {
  const [devise, setDevise] = useState<Devise>("CDF");
  const [reponse, setReponse] = useState<"oui" | "non" | null>(null);
  const [revenu, setRevenu] = useState(false);
  const jour = comptes[devise];
  // La dépense est en francs : le compte en dollars ne bouge pas.
  const depenses = jour.depenses + (reponse === "oui" && devise === "CDF" ? depense.montant : 0);

  return (
    <CadreTelephone hauteur="auto" heure="17:20" className="mx-auto">
      <div className="ec-ecran ac-ecran" role="group" aria-label="Exemple : l'écran du patron, à essayer">
        <div className="ac-ecran-tete">
          <Image src="/images/logo/symbole-couleur.svg" alt="" width={28} height={28} unoptimized />
          <p>Aujourd&apos;hui</p>
          <span className="st-exemple">{exemple}</span>
        </div>
        <Bascule libelle={textes.devise} choix={DEVISES} valeur={devise} onChange={setDevise} />
        <dl className="ac-compte" aria-live="polite">
          <div>
            <dt>Ventes</dt>
            <dd><Echange cle={devise}><Money amount={jour.ventes} currency={devise} /></Echange></dd>
          </div>
          <div>
            <dt>Dépenses approuvées</dt>
            <dd><Echange cle={`${devise}${depenses}`}><Money amount={depenses} currency={devise} /></Echange></dd>
          </div>
          <div>
            <dt>Reste</dt>
            <dd><Echange cle={`${devise}${depenses}`}><Money amount={jour.ventes - depenses} currency={devise} /></Echange></dd>
          </div>
        </dl>
        <div className="ac-demande">
          <p className="ac-demande-titre">Dépense à valider</p>
          <p>
            <strong>{depense.motif}</strong>
            <br />
            <Money amount={depense.montant} currency="CDF" /> · {depense.vendeur}
          </p>
          {reponse === null ? (
            <div className="ac-demande-choix">
              <button type="button" autoFocus={revenu} onClick={() => setReponse("oui")}><CheckLineIcon aria-hidden="true" />Approuver</button>
              <button type="button" onClick={() => setReponse("non")}><CloseLineIcon aria-hidden="true" />Refuser</button>
            </div>
          ) : (
            <Echange cle={reponse} className="ac-demande-choix">
              <span data-reponse={reponse}>{reponse === "oui" ? "Approuvée" : "Refusée"}</span>
              {/* Le bouton choisi disparaît : le focus passe ici. */}
              <button type="button" autoFocus onClick={() => { setReponse(null); setRevenu(true); }}>Changer</button>
            </Echange>
          )}
          <p role="status" className="ac-demande-note">{reponse ? textes.reponse : textes.attente}</p>
        </div>
      </div>
    </CadreTelephone>
  );
}
