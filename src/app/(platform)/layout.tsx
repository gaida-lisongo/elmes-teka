import type { Metadata } from "next";
import { Outfit } from "next/font/google";

export const metadata: Metadata = {
  title: "Plateforme | ELMES-TEKA",
  robots: { index: false, follow: false },
};

/*
 * Console admin : police géométrique Outfit (déjà le fallback officiel de DESIGN-SYSTEM.md),
 * limitée à cet espace. Ses graisses fines (300/400) donnent les grands chiffres légers
 * observés sur toutes les références de ressources/style-graphique.
 */
const outfit = Outfit({ subsets: ["latin"], weight: ["300", "400", "500", "600"], display: "swap" });

export default function PlatformRootLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${outfit.className} platform-console min-h-screen`}>{children}</div>;
}
