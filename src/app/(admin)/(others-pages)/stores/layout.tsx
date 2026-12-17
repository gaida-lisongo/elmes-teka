import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";

/** Le nombre de boutiques dépend du plan : sans exercice payé, retour au tableau de bord. */
export default async function StoresGuardLayout({ children }: { children: React.ReactNode }) {
  await redirectIfNoSubscription();
  return <>{children}</>;
}
