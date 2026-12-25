"use client";

import { useState, type ReactNode } from "react";
import Bascule from "../smart/Bascule";
import type { Lecteur } from "./texte";

const CHOIX = [
  { cle: "tous", nom: "Tout voir" },
  { cle: "Gestionnaire", nom: "Gestionnaire" },
  { cle: "Vendeur", nom: "Vendeur" },
] as const satisfies readonly { cle: Lecteur | "tous"; nom: string }[];

/** Ne garde que les fiches d'un rôle. Les fiches viennent du serveur ; le tri se fait en CSS (data-lecteurs). */
export default function FiltreRole({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<Lecteur | "tous">("tous");
  return (
    <div className="gd-fiches" data-role={role}>
      <Bascule<Lecteur | "tous"> libelle="Votre rôle" choix={CHOIX} valeur={role} onChange={setRole} />
      {children}
    </div>
  );
}
