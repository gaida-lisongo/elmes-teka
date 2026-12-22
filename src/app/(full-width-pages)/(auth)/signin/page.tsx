import SignInForm from "@/components/auth/SignInForm";
import { getHomePath } from "@/lib/auth/home-path";
import { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Connexion | ELMES-TEKA",
  description: "Connexion à ELMES-TEKA.",
};

export default async function SignIn() {
  const home = await getHomePath();

  if (home) {
    redirect(home);
  }

  return <SignInForm />;
}
