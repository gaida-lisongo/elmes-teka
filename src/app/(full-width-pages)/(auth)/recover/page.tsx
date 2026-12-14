"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { recoverAccount } from "@/actions/auth.actions";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { CheckLineIcon } from "@/icons";

type Step = "identity" | "credentials" | "done";

const STEPS = [
  { id: "identity", label: "Identification" },
  { id: "credentials", label: "Nouvelles informations" },
] as const;

export default function RecoverAccountPage() {
  const [step, setStep] = useState<Step>("identity");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [matricule, setMatricule] = useState("");
  const [telephone, setTelephone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  function handleIdentitySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!matricule.trim() || !telephone.trim()) {
      setError("Remplissez le matricule et le numéro de téléphone.");
      return;
    }
    setError(null);
    setStep("credentials");
  }

  function handleCredentialsSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await recoverAccount({ matricule, telephone, newEmail, newPassword, newPasswordConfirmation: confirm });
      if (result.success) {
        setStep("done");
      } else {
        setError(result.message);
      }
    });
  }

  const stepNumber = step === "identity" ? 1 : 2;

  return (
    <div className="flex w-full flex-1 items-center justify-center overflow-y-auto px-4 py-10 lg:w-1/2">
      <div className="w-full max-w-md">
        <div className="mb-8">
          <h1 className="text-page font-bold text-brand-800 dark:text-white">Récupérer votre compte</h1>
          <p className="mt-2 text-body text-gray-600 dark:text-gray-400">
            Vous n&apos;avez plus accès à votre e-mail ? Identifiez-vous avec votre matricule et votre numéro de téléphone.
          </p>
        </div>

        {step !== "done" && (
          <ol className="mb-6 flex gap-4" aria-label={`Étape ${stepNumber} sur 2`}>
            {STEPS.map((s, i) => {
              const done = step === "credentials" && s.id === "identity";
              return (
                <li
                  key={s.id}
                  aria-current={step === s.id ? "step" : undefined}
                  className="flex flex-1 items-center gap-2"
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-body font-semibold ${
                      step === s.id
                        ? "bg-brand-500 text-white"
                        : done
                          ? "bg-brand-500 text-white"
                          : "bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-300"
                    }`}
                  >
                    {done ? <CheckLineIcon aria-hidden="true" className="h-4 w-4" /> : i + 1}
                  </span>
                  <span className={`text-body ${step === s.id ? "font-semibold text-gray-800 dark:text-white" : "text-gray-600 dark:text-gray-400"}`}>
                    {s.label}
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        <div className="rounded-xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-900 sm:p-8">
          {step === "identity" && (
            <form onSubmit={handleIdentitySubmit} className="space-y-5" noValidate>
              <div>
                <Label htmlFor="recover-matricule">Matricule</Label>
                <Input
                  id="recover-matricule"
                  name="matricule"
                  value={matricule}
                  onChange={(e) => setMatricule(e.target.value)}
                  placeholder="Exemple : TEN-2024-AB12CD34"
                  autoComplete="username"
                  className="uppercase"
                  required
                />
              </div>
              <div>
                <Label htmlFor="recover-telephone">Numéro de téléphone</Label>
                <Input
                  id="recover-telephone"
                  name="telephone"
                  type="tel"
                  value={telephone}
                  onChange={(e) => setTelephone(e.target.value)}
                  placeholder="+243 81 234 5678"
                  autoComplete="tel"
                  required
                />
              </div>
              {error && <p role="alert" className="text-body text-error-600 dark:text-error-400">{error}</p>}
              <Button type="submit" className="w-full" size="sm">
                Continuer
              </Button>
            </form>
          )}

          {step === "credentials" && (
            <form onSubmit={handleCredentialsSubmit} className="space-y-5">
              <div className="rounded-lg bg-brand-50 px-4 py-3 text-body text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                Matricule vérifié : <strong>{matricule.toUpperCase()}</strong>
              </div>
              <div>
                <Label htmlFor="recover-email">Nouvelle adresse e-mail</Label>
                <Input
                  id="recover-email"
                  name="email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="nom@exemple.com"
                  autoComplete="email"
                  required
                />
              </div>
              <div>
                <Label htmlFor="recover-password">Nouveau mot de passe</Label>
                <Input
                  id="recover-password"
                  name="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                  hint="8 caractères minimum, avec une majuscule, une minuscule et un chiffre."
                />
              </div>
              <div>
                <Label htmlFor="recover-confirm">Confirmer le mot de passe</Label>
                <Input
                  id="recover-confirm"
                  name="confirm-password"
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
                  required
                />
              </div>
              {error && <p role="alert" className="text-body text-error-600 dark:text-error-400">{error}</p>}
              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    setStep("identity");
                    setError(null);
                  }}
                >
                  Retour
                </Button>
                <Button type="submit" size="sm" className="flex-1" loading={isPending}>
                  {isPending ? "Récupération…" : "Récupérer mon compte"}
                </Button>
              </div>
            </form>
          )}

          {step === "done" && (
            <div className="space-y-4">
              <h2 className="flex items-center gap-2 text-section font-bold text-gray-800 dark:text-white">
                <CheckLineIcon aria-hidden="true" className="h-6 w-6 text-success-600" />
                Compte récupéré
              </h2>
              <p className="text-body text-gray-600 dark:text-gray-400">
                Votre e-mail et votre mot de passe ont été mis à jour. Vous pouvez maintenant vous connecter.
              </p>
              <Link
                href="/signin"
                className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-brand-500 px-4 text-body font-medium text-white hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
              >
                Se connecter
              </Link>
            </div>
          )}
        </div>

        {step === "identity" && (
          <p className="mt-4 text-body text-gray-600 dark:text-gray-400">
            Vous vous souvenez de votre e-mail ?{" "}
            <Link href="/signin" className="inline-flex min-h-11 items-center font-medium text-brand-600 underline dark:text-brand-400">
              Connexion normale
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
