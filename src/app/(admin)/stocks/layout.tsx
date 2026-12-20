import { redirectIfNoSubscription } from "@/lib/payments/subscription-access";

/** Zone verrouillée : sans exercice payé et en cours de validité, retour au tableau de bord (choix du plan). */
export default async function SubscriptionGuardLayout({ children }: { children: React.ReactNode }) {
  await redirectIfNoSubscription();
  return <>{children}</>;
}
