"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { checkInInvitation, confirmInvitation } from "@/actions/events.actions";
import Button from "@/components/ui/button/Button";

/** Boutons de la page d'invitation : confirmation par l'invité, enregistrement à l'entrée par l'administrateur. */
export default function InvitationActions({ code, canConfirm, isAdmin }: { code: string; canConfirm: boolean; isAdmin: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const run = async (action: () => Promise<{ success: boolean; message: string }>) => {
    setBusy(true);
    const res = await action();
    setBusy(false);
    setMessage({ ok: res.success, text: res.message });
    if (res.success) router.refresh();
  };

  if (!canConfirm && !isAdmin) return null;

  return (
    <div className="space-y-3">
      {canConfirm && (
        <Button className="w-full" loading={busy} onClick={() => run(() => confirmInvitation(code))}>
          Je confirme ma présence
        </Button>
      )}
      {isAdmin && (
        <Button className="w-full" variant="outline" loading={busy} onClick={() => run(() => checkInInvitation(code))}>
          Accueil : marquer présent
        </Button>
      )}
      {message && <p className={`text-center text-sm ${message.ok ? "text-success-600" : "text-error-500"}`}>{message.text}</p>}
    </div>
  );
}
