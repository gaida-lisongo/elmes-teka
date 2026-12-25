import type { Metadata } from "next";
import Histoire from "@/components/site/a-propos/Histoire";
import Ouverture from "@/components/site/a-propos/Ouverture";
import { Convictions, Entreprise } from "@/components/site/a-propos/Sections";
import { SEO } from "@/content/site/commun";
import "@/components/site/a-propos/a-propos.css";

export const metadata: Metadata = SEO.aPropos;

export default function AboutPage() {
  return (
    <>
      <Ouverture />
      <Histoire />
      <Entreprise />
      <Convictions />
    </>
  );
}
