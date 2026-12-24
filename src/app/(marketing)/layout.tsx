import { Londrina_Solid, Outfit, Overpass, Patrick_Hand } from "next/font/google";
import PromoSpotlight from "@/components/marketing/PromoSpotlight";
import Menu from "@/components/site/Menu";
import PiedDePage from "@/components/site/PiedDePage";
import Mouvement from "@/components/site/smart/Mouvement";
import "./marketing.css";
import "./site.css";

// Polices du site public seulement : hébergées par Next, les espaces connectés gardent les leurs.
const policeTitre = Londrina_Solid({ subsets: ["latin"], weight: "900", variable: "--st-police-titre" });
const policeTexte = Overpass({ subsets: ["latin"], variable: "--st-police-texte" });
// Ancien style, encore lu par /packs (ardoise, registre) : à retirer avec lui.
const policeMain = Patrick_Hand({ subsets: ["latin"], weight: "400", variable: "--st-police-main", preload: false });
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
      <Mouvement>
        <Menu />

        <main className="flex-1">{children}</main>

        <PromoSpotlight />

        <PiedDePage />
      </Mouvement>
    </div>
  );
}
