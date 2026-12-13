import MarketingDock from "@/components/marketing/MarketingDock";
import MarketingFooter from "@/components/marketing/MarketingFooter";
import PromoSpotlight from "@/components/marketing/PromoSpotlight";
import MetaPixel from "@/components/events/MetaPixel";
import "./marketing.css";

// Pages statiques régénérées toutes les 5 minutes (ISR) : la promo du moment est lue via le cache
// (Redis) et chaque modification de promo invalide les pages. Le build tolère une base injoignable.
export const revalidate = 300;

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="et-marketing min-h-screen flex flex-col">
      <MetaPixel />
      <MarketingDock />

      <main className="flex-1">{children}</main>

      <PromoSpotlight />

      <MarketingFooter />
    </div>
  );
}
