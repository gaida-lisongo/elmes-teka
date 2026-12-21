import ErrorScreen from "@/components/console/ErrorScreen";
import { GroupIcon } from "@/icons";

export default function TenantNotFound() {
  return (
    <ErrorScreen
      variant="inline"
      code="404"
      icon={<GroupIcon />}
      title="Compte introuvable"
      hint="Ce compte n'existe pas ou a été supprimé."
      primary={{ label: "Retour à la liste des comptes", href: "/platform/tenants" }}
    />
  );
}
