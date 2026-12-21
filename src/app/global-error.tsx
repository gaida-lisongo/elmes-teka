"use client";

import "./globals.css";
import ErrorScreen from "@/components/console/ErrorScreen";

/** Dernier recours : l'application entière n'a pas pu démarrer (remplace le layout racine). */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="fr">
      <body>
        <ErrorScreen
          code="Oups"
          title="ELMES-TEKA n'a pas pu s'ouvrir"
          hint="Une erreur empêche l'application de démarrer. Réessayez ; si le problème continue, contactez le support ELMES."
          primary={{ label: "Réessayer", onClick: reset }}
          reference={error.digest}
        />
      </body>
    </html>
  );
}
