"use client";

import { useEffect } from "react";
import ErrorScreen from "@/components/console/ErrorScreen";

/** Erreur inattendue d'une page hors coque : on propose de réessayer, avec la référence technique. */
export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorScreen
      code="Oups"
      title="Un problème est survenu"
      hint="La page n'a pas pu s'afficher. Réessayez dans un instant ; si le problème continue, contactez le support ELMES."
      primary={{ label: "Réessayer", onClick: reset }}
      secondary={{ label: "Page d'accueil", href: "/" }}
      reference={error.digest}
    />
  );
}
