import type { Metadata } from "next";
import { SEO } from "@/content/site/commun";
import { Fiches, Fin, Ouverture, Videos } from "@/components/site/guide/Accueil";
import "@/components/site/guide/guide.css";

export const metadata: Metadata = SEO.guide;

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
