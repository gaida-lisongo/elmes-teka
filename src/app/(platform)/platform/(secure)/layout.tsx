import { requirePlatformAdmin } from "@/lib/auth/platform-admin";
import { getPreferredCurrency } from "@/lib/utils/currency-server";
import { CurrencyProvider } from "@/context/CurrencyContext";
import PlatformNav from "@/components/platform/PlatformNav";

/*
 * Coque de la console, bord à bord (choix de l'utilisateur : pas de marge autour) :
 * fond teinté sur toute la page, les panneaux blancs des pages se détachent dessus.
 */
export default async function PlatformSecureLayout({ children }: { children: React.ReactNode }) {
  const admin = await requirePlatformAdmin();
  const preferredCurrency = await getPreferredCurrency();

  return (
    <CurrencyProvider initialPreference={preferredCurrency}>
      {/* Bord à bord : la console occupe tout l'écran, seul le contenu garde un espacement intérieur. */}
      <div className="flex min-h-screen flex-col bg-[#F3F6FB]/80 dark:bg-[#0A1526]/85">
        <header className="relative z-40 px-3 pt-3 sm:px-6 sm:pt-5 lg:px-8 lg:pt-6">
          <PlatformNav email={admin.email} />
        </header>
        <main className="flex-1 px-3 pb-6 pt-6 sm:px-6 sm:pb-8 sm:pt-8 lg:px-8">{children}</main>
      </div>
    </CurrencyProvider>
  );
}
