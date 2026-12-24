"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { checkInInvitation, confirmInvitation } from "@/actions/events.actions";
import Bouton from "@/components/site/Bouton";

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
        <Bouton className="w-full" disabled={busy} aria-busy={busy} onClick={() => run(() => confirmInvitation(code))}>
          Je confirme ma présence
        </Bouton>
      )}
      {isAdmin && (
        <Bouton className="w-full" variante="secondaire" disabled={busy} aria-busy={busy} onClick={() => run(() => checkInInvitation(code))}>
          Accueil : marquer présent
        </Bouton>
      )}
      {message && <p role="status" className={`text-center font-semibold ${message.ok ? "text-[#14612f]" : "text-[#b3261e]"}`}>{message.text}</p>}
    </div>
  );
}
