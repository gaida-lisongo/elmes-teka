"use client";

import { useEffect } from "react";
import ErrorScreen from "@/components/console/ErrorScreen";
import { AlertIcon } from "@/icons";

/** Erreur d'une page de l'espace Tenant / Vendeur : affichée dans la coque, la navigation reste utilisable. */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorScreen
      variant="inline"
      code="Oups"
      icon={<AlertIcon />}
      title="Cette page n'a pas pu se charger"
      hint="Aucune donnée n'a été modifiée. Réessayez ; si le problème continue, contactez le support ELMES depuis la bulle d'aide en haut de l'écran."
      primary={{ label: "Réessayer", onClick: reset }}
      secondary={{ label: "Tableau de bord", href: "/dashboard" }}
      reference={error.digest}
    />
  );
}
