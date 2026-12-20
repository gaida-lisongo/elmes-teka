import { requirePlatformAdmin } from "@/lib/auth/platform-admin";
import { getPreferredCurrency } from "@/lib/utils/currency-server";
import { CurrencyProvider } from "@/context/CurrencyContext";
import PlatformNav from "@/components/platform/PlatformNav";

/*
 * Coque de la console : une seule « carte flottante » arrondie, teintée et translucide,
 * posée sur le fond à halos (.platform-console). Les panneaux blancs des pages se
 * détachent sur cette teinte, comme sur les références style-graphique.
 */
export default async function PlatformSecureLayout({ children }: { children: React.ReactNode }) {
  const admin = await requirePlatformAdmin();
  const preferredCurrency = await getPreferredCurrency();

  return (
    <CurrencyProvider initialPreference={preferredCurrency}>
      <div className="min-h-screen p-2 sm:p-5 lg:p-8">
        <div className="mx-auto flex min-h-[calc(100vh-1rem)] max-w-[1440px] flex-col rounded-[28px] bg-[#F3F6FB]/85 shadow-[0_40px_100px_-40px_rgba(16,43,80,0.45)] ring-1 ring-white/80 backdrop-blur-xl dark:bg-[#0A1526]/85 dark:ring-white/[0.06] sm:min-h-[calc(100vh-2.5rem)] sm:rounded-[36px] lg:min-h-[calc(100vh-4rem)]">
          <header className="relative z-40 px-3 pt-3 sm:px-6 sm:pt-5 lg:px-8 lg:pt-6">
            <PlatformNav email={admin.email} />
          </header>
          <main className="flex-1 px-3 pb-6 pt-6 sm:px-6 sm:pb-8 sm:pt-8 lg:px-8">{children}</main>
        </div>
      </div>
    </CurrencyProvider>
  );
}
