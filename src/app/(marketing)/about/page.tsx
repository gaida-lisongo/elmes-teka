import type { Metadata } from "next";
import Histoire from "@/components/site/a-propos/Histoire";
import Ouverture from "@/components/site/a-propos/Ouverture";
import { Convictions, Entreprise } from "@/components/site/a-propos/Sections";
import "@/components/site/a-propos/a-propos.css";

export const metadata: Metadata = {
  title: "À propos | ELMES-TEKA",
  description:
    "Construire l'infrastructure de données du commerce congolais — découvrez la mission d'ELMES-TEKA et d'ELectro MEcatronique Services.",
};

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
