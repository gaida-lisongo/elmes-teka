import type { Metadata } from "next";
import { Fiches, Fin, Ouverture, Videos } from "@/components/site/guide/Accueil";
import "@/components/site/guide/guide.css";

export const metadata: Metadata = {
  title: "Guide et formation | ELMES-TEKA",
  description:
    "Apprenez à utiliser ELMES-TEKA pas à pas : ventes, stocks, vendeurs, trésorerie, clôture. Captures et vidéos de la plateforme réelle.",
};

export default function GuidePage() {
  return (
    <>
      <Ouverture />
      <Videos />
      <Fiches />
      <Fin />
    </>
  );
}
