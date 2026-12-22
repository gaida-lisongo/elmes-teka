"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { authenticateUser, type UserSearchResult } from "@/actions/auth.actions";
import UserSearch from "@/components/auth/UserSearch";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Spinner from "@/components/ui/spinner/Spinner";
import { ACCOUNT_STATUS_LABELS, ACCOUNT_TYPE_LABELS } from "@/components/auth/account-labels";
import { AuthPanel, authButton, authLink, FormError, PasswordToggle } from "@/components/auth/auth-ui";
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
    <AuthPanel title="Connexion" subtitle="Sélectionnez votre compte avec un pseudo, un téléphone ou un e-mail.">
      <form onSubmit={submit} className="space-y-5">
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
              className="pr-14"
            />
            <PasswordToggle shown={showPassword} onToggle={() => setShowPassword((value) => !value)} />
          </div>
        </div>

        {selectedUser && (
          <div className="rounded-2xl bg-brand-25 px-4 py-3 text-sm text-gray-600 dark:bg-white/[0.04] dark:text-gray-300">
            Profil détecté : {(selectedUser.accountType && ACCOUNT_TYPE_LABELS[selectedUser.accountType]) || "non détecté"} · {ACCOUNT_STATUS_LABELS[selectedUser.status] ?? selectedUser.status}
          </div>
        )}

        {error && <FormError>{error}</FormError>}

        <button type="submit" className={`${authButton.primary} w-full`} disabled={isPending}>
          {isPending && <Spinner className="h-4 w-4" />}
          {isPending ? "Connexion…" : "Se connecter"}
        </button>
      </form>

      <div className="mt-6 text-center text-sm text-gray-600 dark:text-gray-400">
        <p>
          Vous lancez votre activité ?{" "}
          <Link href="/signup" className={authLink}>
            Créer un compte entrepreneur
          </Link>
        </p>
        <p>
          E-mail perdu ?{" "}
          <Link href="/recover" className={authLink}>
            Récupérer votre compte
          </Link>
        </p>
      </div>
    </AuthPanel>
  );
}
