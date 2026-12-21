import type { Metadata } from "next";
import ErrorScreen from "@/components/console/ErrorScreen";

export const metadata: Metadata = { title: "Page introuvable | ELMES-TEKA" };

/** 404 globale : adresse inconnue, hors de toute coque. */
export default function NotFound() {
  return (
    <ErrorScreen
      code="404"
      title="Cette page est introuvable"
      hint="L'adresse est peut-être mal saisie, ou la page a été déplacée. Vos données, elles, n'ont pas bougé."
      primary={{ label: "Aller au tableau de bord", href: "/dashboard" }}
      secondary={{ label: "Page d'accueil", href: "/" }}
    />
  );
}
