import type { Metadata } from "next";
import { Appel, Ecrire, Horaires, Ouverture } from "@/components/site/contact/Sections";
import { SEO } from "@/content/site/commun";
import "@/components/site/contact/contact.css";

export const metadata: Metadata = SEO.contact;

export default function ContactPage() {
  return (
    <>
      <Ouverture />
      <Ecrire />
      <Horaires />
      <Appel />
    </>
  );
}
