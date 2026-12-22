import { isPlan } from "@/lib/payments/plans";
import SignUpForm from "@/components/auth/SignUpForm";
import { getAdminShellAccount } from "@/lib/auth/admin-shell";
import { getHomePath } from "@/lib/auth/home-path";
import { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Inscription entrepreneur | ELMES-TEKA",
  description: "Création d'un compte entrepreneur ELMES-TEKA.",
};

export default async function SignUp({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string; code?: string; plan?: string }>;
}) {
  const params = await searchParams;
  const home = await getHomePath();

  if (home) {
    // Patron déjà configuré venu d'un bouton « Choisir un pack » : page des exercices.
    const isTenant = home === "/dashboard" && (await getAdminShellAccount())?.account.type === "TENANT";
    redirect(isTenant && isPlan(params.plan) ? `/annees?plan=${params.plan}` : home);
  }

  const initialCode = (params.ref ?? params.code ?? "").trim().toUpperCase().slice(0, 30);

  const initialPlan = isPlan(params.plan) ? params.plan : "STARTER";

  return <SignUpForm initialCode={initialCode} initialPlan={initialPlan} />;
}
