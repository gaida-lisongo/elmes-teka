import { Londrina_Solid, Outfit, Overpass, Patrick_Hand } from "next/font/google";
import PromoSpotlight from "@/components/marketing/PromoSpotlight";
import Menu from "@/components/site/Menu";
import PiedDePage from "@/components/site/PiedDePage";
import "./marketing.css";
import "./site.css";

// Polices du site public seulement : hébergées par Next, les espaces connectés gardent les leurs.
// Titre : lettres de peintre d'enseignes. Texte : lettres de panneaux routiers. Main : craie et cahier.
const policeTitre = Londrina_Solid({ subsets: ["latin"], weight: "900", variable: "--st-police-titre" });
const policeTexte = Overpass({ subsets: ["latin"], variable: "--st-police-texte" });
const policeMain = Patrick_Hand({ subsets: ["latin"], weight: "400", variable: "--st-police-main" });
// Les écrans de l'application gardent la police de l'application.
const policeEcran = Outfit({ subsets: ["latin"], variable: "--st-police-ecran", preload: false });

// Pages statiques régénérées toutes les 5 minutes (ISR) : la promo du moment est lue via le cache
// (Redis) et chaque modification de promo invalide les pages. Le build tolère une base injoignable.
export const revalidate = 300;

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`${policeTitre.variable} ${policeTexte.variable} ${policeMain.variable} ${policeEcran.variable} st-root et-marketing min-h-screen flex flex-col`}>
      <Menu />

      <main className="flex-1">{children}</main>

      <PromoSpotlight />

      <PiedDePage />
    </div>
  );
}
