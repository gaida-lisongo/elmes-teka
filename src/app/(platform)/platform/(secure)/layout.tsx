import { logoutPlatformAdmin } from "@/actions/platform.actions";
import PlatformShell from "@/components/platform/PlatformShell";
import { requirePlatformAdmin } from "@/lib/auth/platform-admin";

export default async function PlatformSecureLayout({ children }: { children: React.ReactNode }) {
  const admin = await requirePlatformAdmin();
  return (
    <PlatformShell email={admin.email} logoutAction={logoutPlatformAdmin}>
      {children}
    </PlatformShell>
  );
}
