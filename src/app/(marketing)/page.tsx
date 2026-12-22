import Accueil from "@/components/site/avenue/accueil/Accueil";
import Mur from "@/components/site/avenue/accueil/Mur";
import { SEO } from "@/content/site/commun";
import type { Metadata } from "next";

// Le bandeau des codes promo publics est rafraîchi toutes les 5 minutes (et à chaque modification admin).
export const revalidate = 300;

export const metadata: Metadata = SEO.accueil;

export default function HomePage() {
  return (
    <Accueil>
      <Mur />
    </Accueil>
  );
}
