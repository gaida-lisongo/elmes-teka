"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { authenticateUser, type UserSearchResult } from "@/actions/auth.actions";
import UserSearch from "@/components/auth/UserSearch";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { EyeCloseIcon, EyeIcon } from "@/icons";
import Link from "next/link";

export default function SignInForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserSearchResult | null>(null);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    startTransition(async () => {
      const response = await authenticateUser({
        identifier,
        password,
        userId: selectedUser?.id,
      });

      if (!response.success) {
        setError(response.message);
        return;
      }

      router.push(response.data.redirectTo);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col flex-1 lg:w-1/2 w-full overflow-y-auto no-scrollbar">
      <div className="flex flex-col justify-center flex-1 w-full max-w-md mx-auto">
        <div className="mb-5 sm:mb-8">
          <h1 className="mb-2 text-page font-bold text-brand-800 dark:text-white">
            Connexion
          </h1>
          <p className="text-body text-gray-600 dark:text-gray-400">
            Sélectionnez votre compte avec un pseudo, un téléphone ou un e-mail.
          </p>
        </div>

        <form onSubmit={submit}>
          <div className="space-y-6">
            <UserSearch
              selectedUserId={selectedUser?.id || ""}
              onSelect={(user, textValue) => {
                setSelectedUser(user);
                setIdentifier(textValue);
              }}
            />

            <div>
              <Label htmlFor="signin-password">
                Mot de passe <span className="text-error-500">*</span>
              </Label>
              <div className="relative">
                <Input
                  id="signin-password"
                  name="password"
                  autoComplete="current-password"
                  required
                  type={showPassword ? "text" : "password"}
                  placeholder="Votre mot de passe"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-0 top-1/2 z-30 inline-flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-brand-500"
                  aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeIcon aria-hidden="true" className="fill-gray-500 dark:fill-gray-400" />
                  ) : (
                    <EyeCloseIcon aria-hidden="true" className="fill-gray-500 dark:fill-gray-400" />
                  )}
                </button>
              </div>
            </div>

            {selectedUser && (
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-body text-gray-600 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400">
                Profil détecté : {selectedUser.accountType || "non détecté"} - {selectedUser.status}
              </div>
            )}

            {error && <p role="alert" className="text-body text-error-600 dark:text-error-400">{error}</p>}

            <Button className="w-full" size="sm" type="submit" loading={isPending}>
              {isPending ? "Connexion…" : "Se connecter"}
            </Button>
          </div>
        </form>

        <div className="mt-5 space-y-2">
          <p className="text-body font-normal text-center text-gray-700 dark:text-gray-400 sm:text-start">
            Vous lancez votre activité ?{" "}
            <Link
              href="/signup"
              className="inline-flex min-h-11 items-center text-brand-600 underline hover:text-brand-700 dark:text-brand-400"
            >
              Créer un compte entrepreneur
            </Link>
          </p>
          <p className="text-body text-center text-gray-600 dark:text-gray-400 sm:text-start">
            E-mail perdu ?{" "}
            <Link
              href="/recover"
              className="inline-flex min-h-11 items-center text-brand-600 underline hover:text-brand-700 dark:text-brand-400"
            >
              Récupérer votre compte
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
