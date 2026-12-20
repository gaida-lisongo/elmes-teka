import ErrorScreen from "@/components/console/ErrorScreen";
import { InfoIcon } from "@/icons";

/** Élément introuvable dans l'espace Tenant / Vendeur : la coque (navigation) reste affichée. */
export default function AdminNotFound() {
  return (
    <ErrorScreen
      variant="inline"
      code="404"
      icon={<InfoIcon />}
      title="Élément introuvable"
      hint="Cet élément n'existe pas, a été supprimé ou n'appartient pas à votre commerce."
      primary={{ label: "Retour au tableau de bord", href: "/dashboard" }}
    />
  );
}
