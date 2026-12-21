"use client";

import { useEffect } from "react";
import ErrorScreen from "@/components/console/ErrorScreen";
import { AlertIcon } from "@/icons";

/** Erreur d'une page de la console admin, dans la coque. */
export default function PlatformError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorScreen
      variant="inline"
      code="Oups"
      icon={<AlertIcon />}
      title="Cette page n'a pas pu se charger"
      hint="Aucune donnée n'a été modifiée. Réessayez dans un instant."
      primary={{ label: "Réessayer", onClick: reset }}
      secondary={{ label: "Supervision", href: "/platform" }}
      reference={error.digest}
    />
  );
}
