"use client";

import { useState } from "react";
import { createTicket } from "@/actions/tickets.actions";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Button from "@/components/ui/button/Button";
import { Drawer } from "@/components/ui/drawer";
import { ChatIcon } from "@/icons";

/** Point d'entree minimal pour le support : un ticket simple (sujet + message) vu par l'administrateur. */
export default function SupportTicketButton() {
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const close = () => {
    setOpen(false);
    setSubject("");
    setMessage("");
    setErrors({});
    setResult(null);
  };

  const submit = async () => {
    setSending(true);
    setErrors({});
    setResult(null);
    const res = await createTicket({ subject, message });
    setSending(false);
    if (!res.success) {
      setErrors(res.errors ?? {});
      setResult({ ok: false, text: res.message });
      return;
    }
    setResult({ ok: true, text: res.message });
    setSubject("");
    setMessage("");
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Contacter le support"
        title="Contacter le support"
        className="flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 transition-colors hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-900 dark:hover:bg-white/[0.05]"
      >
        <ChatIcon />
      </button>

      <Drawer
        isOpen={open}
        onClose={close}
        loading={sending}
        title="Contacter le support"
        description="Une question, un probleme ? Ecrivez a l'equipe ELMES, nous revenons vers vous rapidement."
      >
        <div className="space-y-4">
          <div>
            <Label>Sujet *</Label>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Ex. Probleme de paiement" error={!!errors.subject} hint={errors.subject} />
          </div>
          <div>
            <Label>Message *</Label>
            <TextArea rows={4} value={message} onChange={setMessage} placeholder="Decrivez votre demande..." error={!!errors.message} hint={errors.message} />
          </div>

          {result && <p className={`text-sm ${result.ok ? "text-success-600" : "text-error-500"}`}>{result.text}</p>}

          <div className="flex justify-end">
            <Button onClick={submit} loading={sending} disabled={subject.trim().length < 3 || message.trim().length < 5}>
              Envoyer
            </Button>
          </div>
        </div>
      </Drawer>
    </>
  );
}
