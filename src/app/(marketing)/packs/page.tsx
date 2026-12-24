import type { Metadata } from "next";
import PromoBanner from "@/components/marketing/PromoBanner";
import Aide from "@/components/site/packs/Aide";
import Ouverture from "@/components/site/packs/Ouverture";
import { Comparer, Fin, Questions } from "@/components/site/packs/Sections";
import { SEO } from "@/content/site/commun";
import "@/components/site/packs/packs.css";

// Même cache que l'accueil : codes promo publics rafraîchis toutes les 5 minutes.
export const revalidate = 300;

export const metadata: Metadata = SEO.packs;

export default function PacksPage() {
  return (
    <>
      <Ouverture />
      <PromoBanner />
      <Aide />
      <Comparer />
      <Questions />
      <Fin />
    </>
  );
}
