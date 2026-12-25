import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Etapes, Suite, Tete } from "@/components/site/guide/Fiche";
import { GUIDE_TOPICS, getTopic } from "@/content/guide";
import "@/components/site/guide/guide.css";

export function generateStaticParams() {
  return GUIDE_TOPICS.map((topic) => ({ slug: topic.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const topic = getTopic((await params).slug);
  if (!topic) return {};
  return { title: `${topic.title} | Guide ELMES-TEKA`, description: topic.summary };
}

export default async function GuideTopicPage({ params }: { params: Promise<{ slug: string }> }) {
  const topic = getTopic((await params).slug);
  if (!topic) notFound();

  return (
    <>
      <Tete fiche={topic} />
      <Etapes fiche={topic} />
      <Suite fiche={topic} />
    </>
  );
}
