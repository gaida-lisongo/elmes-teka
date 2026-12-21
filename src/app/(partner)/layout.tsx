import { redirect } from "next/navigation";
import { Outfit } from "next/font/google";

import PartnerShell from "@/components/partner/PartnerShell";
import { getPartnerSession } from "@/lib/auth/partner-session";
import FinancingShare from "@/lib/models/FinancingShare";

const outfit = Outfit({ subsets: ["latin"], weight: ["300", "400", "500", "600"], display: "swap" });

/** Espace Partenaire : sans session partenaire valide (compte et institution actifs), retour à la connexion. */
export default async function PartnerLayout({ children }: { children: React.ReactNode }) {
  const session = await getPartnerSession();
  if (!session) redirect("/signin");
  const pendingCount = await FinancingShare.countDocuments({ partnerId: session.partnerId, status: "EN_ATTENTE" });
  return (
    <div className={`${outfit.className} platform-console min-h-screen`}>
      <PartnerShell partnerId={session.partnerId} institutionName={session.institutionName} email={session.email} pendingCount={pendingCount}>
        {children}
      </PartnerShell>
    </div>
  );
}
