import type { Metadata } from "next";
import PromoBanner from "@/components/marketing/PromoBanner";
import Ouverture from "@/components/site/accueil/Ouverture";
import { Appel, Appuis, Boutiques, Etapes, Prix, Questions, Soir, Suivi } from "@/components/site/accueil/Sections";
import Webinaires from "@/components/site/accueil/Webinaires";
import { SEO } from "@/content/site/commun";
import "@/components/site/accueil/accueil.css";

// Le bandeau des codes promo publics est rafraîchi toutes les 5 minutes (et à chaque modification admin).
export const revalidate = 300;

export const metadata: Metadata = SEO.accueil;

export default function HomePage() {
  return (
    <>
      <Ouverture />
      <PromoBanner />
      <Suivi />
      <Soir />
      <Boutiques />
      <Appuis />
      <Prix />
      <Etapes />
      <Webinaires />
      <Questions />
      <Appel />
    </>
  );
}
