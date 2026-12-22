"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { checkTenantIdentityAvailability, createTenantAccount } from "@/actions/auth.actions";
import { trackPixel } from "@/components/events/MetaPixel";
import { uploadToCloudinary } from "@/actions/cloudinary.actions";
import FileInput from "@/components/form/input/FileInput";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Label from "@/components/form/Label";
import Select from "@/components/form/Select";
import { AuthPanel, authButton, authLink, FormError, PasswordToggle } from "@/components/auth/auth-ui";
import Spinner from "@/components/ui/spinner/Spinner";
import { CheckLineIcon } from "@/icons";
import { PLANS, type Plan } from "@/lib/payments/plans";
import type { TenantType } from "@/lib/models/User";
import Link from "next/link";

interface TenantDocumentInput {
  title: string;
  url: string;
  publicId: string;
}

interface SignUpFormState {
  pseudo: string;
  telephone: string;
  email: string;
  designation: string;
  descriptionTitle: string;
  descriptionContent: string;
  type: TenantType;
  logo: string;
  photo: string;
  password: string;
  passwordConfirmation: string;
  code: string;
}

const STEP_TITLES = ["Identité", "Marque ou entreprise", "Sécurité"] as const;

const tenantTypeOptions = [
  { value: "INDIVIDUAL", label: "Entrepreneur individuel" },
  { value: "COMPANY", label: "Entreprise" },
  { value: "ORGANIZATION", label: "Organisation" },
];

export default function SignUpForm({ initialCode = "", initialPlan = "STARTER" }: { initialCode?: string; initialPlan?: Plan }) {
  const [preferredPlan, setPreferredPlan] = useState<Plan>(initialPlan);
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);
  const [isCheckingIdentity, setIsCheckingIdentity] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState("");
  const [uploadedPublicIds, setUploadedPublicIds] = useState<string[]>([]);
  const [documentTitle, setDocumentTitle] = useState("");

  const [form, setForm] = useState<SignUpFormState>({
    pseudo: "",
    telephone: "",
    email: "",
    designation: "",
    descriptionTitle: "",
    descriptionContent: "",
    type: "COMPANY" as TenantType,
    logo: "",
    photo: "",
    password: "",
    passwordConfirmation: "",
    code: initialCode,
  });
  const [documents, setDocuments] = useState<TenantDocumentInput[]>([]);

  function updateField<K extends keyof SignUpFormState>(
    name: K,
    value: SignUpFormState[K]
  ) {
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
  }

  function validateCurrentStep(): boolean {
    const nextErrors: Record<string, string> = {};

    if (step === 1) {
      if (form.pseudo.trim().length < 2) nextErrors.pseudo = "Le pseudo est obligatoire.";
      if (form.telephone.replace(/[^\d+]/g, "").length < 8) nextErrors.telephone = "Le téléphone est invalide.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim().toLowerCase())) {
        nextErrors.email = "L'e-mail est invalide.";
      }
    }

    if (step === 2) {
      if (form.designation.trim().length < 2) nextErrors.designation = "La marque ou entreprise est obligatoire.";
      if (form.descriptionTitle.trim().length < 2) nextErrors.descriptionTitle = "Le titre de présentation est obligatoire.";
      if (form.descriptionContent.trim().length < 10) nextErrors.descriptionContent = "La présentation doit être plus détaillée.";
    }

    if (step === 3) {
      if (form.password.length < 8) nextErrors.password = "Le mot de passe doit contenir au moins 8 caractères.";
      if (form.password !== form.passwordConfirmation) {
        nextErrors.passwordConfirmation = "La confirmation ne correspond pas.";
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function nextStep() {
    if (!validateCurrentStep()) {
      return;
    }

    if (step === 1) {
      setIsCheckingIdentity(true);
      const response = await checkTenantIdentityAvailability({
        email: form.email,
        telephone: form.telephone,
      });
      setIsCheckingIdentity(false);

      if (!response.success) {
        setGlobalError(response.message);
        return;
      }
    }

    setGlobalError("");
    setStep((current) => Math.min(current + 1, 3));
  }

  async function uploadFile(file: File, folder: string): Promise<{ url: string; publicId: string } | null> {
    setIsUploading(true);
    setGlobalError("");

    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", folder);

    const response = await uploadToCloudinary(formData);
    setIsUploading(false);

    if (!response.success) {
      setGlobalError(response.error);
      return null;
    }

    setUploadedPublicIds((current) => [...current, response.publicId]);
    return response;
  }

  async function handleLogoUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const result = await uploadFile(file, "elmes-teka/tenants/logos");
    if (result) updateField("logo", result.url);
  }

  async function handlePhotoUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const result = await uploadFile(file, "elmes-teka/users");
    if (result) updateField("photo", result.url);
  }

  async function handleDocumentUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !documentTitle.trim()) {
      setErrors((current) => ({ ...current, documentTitle: "Ajoutez un titre avant le fichier." }));
      return;
    }

    const result = await uploadFile(file, "elmes-teka/tenants/documents");

    if (result) {
      setDocuments((current) => [
        ...current,
        { title: documentTitle.trim(), url: result.url, publicId: result.publicId },
      ]);
      setDocumentTitle("");
      setErrors((current) => ({ ...current, documentTitle: "" }));
    }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!validateCurrentStep()) return;

    startTransition(async () => {
      const response = await createTenantAccount({
        pseudo: form.pseudo,
        telephone: form.telephone,
        email: form.email,
        password: form.password,
        passwordConfirmation: form.passwordConfirmation,
        photo: form.photo || null,
        designation: form.designation,
        logo: form.logo || null,
        type: form.type,
        description: [
          {
            title: form.descriptionTitle,
            content: form.descriptionContent,
          },
        ],
        documents: documents.map(({ title, url }) => ({ title, url })),
        uploadedPublicIds,
        code: form.code,
        preferredPlan,
      });

      if (!response.success) {
        setGlobalError(response.message);
        setErrors(response.errors || {});
        return;
      }

      // Même eventID que l'envoi serveur : Meta ne compte l'inscription qu'une fois.
      trackPixel("CompleteRegistration", { content_name: preferredPlan, status: "registered" }, response.data.metaEventId);
      router.push(response.data.redirectTo);
      router.refresh();
    });
  }

  return (
    <AuthPanel
      title="Création de compte entrepreneur"
      subtitle="Cette inscription est réservée à l'entrepreneur. Les vendeurs sont créés ensuite par leur gestionnaire."
    >
        <ol className="mb-6 flex gap-2" aria-label={`Étape ${step} sur 3`}>
          {STEP_TITLES.map((title, index) => {
            const number = index + 1;
            return (
              <li key={title} aria-current={step === number ? "step" : undefined} className="min-w-0 flex-1">
                <div className={`h-1.5 rounded-full transition-colors ${number <= step ? "bg-brand-500 dark:bg-brand-400" : "bg-gray-100 dark:bg-white/10"}`} />
                <p className={`mt-2 flex items-start gap-1.5 text-xs leading-4 ${step === number ? "font-medium text-gray-900 dark:text-white" : "text-gray-500 dark:text-gray-400"}`}>
                  {number < step ? <CheckLineIcon aria-hidden="true" className="h-4 w-4 shrink-0" /> : <span>{number}.</span>}
                  <span>{title}</span>
                </p>
              </li>
            );
          })}
        </ol>

        <form onSubmit={submit}>
          {step === 1 && <div className="mb-6 rounded-[22px] bg-brand-25 p-5 dark:bg-white/[0.04]">
            <Label htmlFor="preferred-plan">Votre pack</Label>
            <select id="preferred-plan" value={preferredPlan} onChange={event => setPreferredPlan(event.target.value as Plan)} className="w-full border border-gray-300 bg-white text-sm text-gray-800 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-400 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90">
              {Object.entries(PLANS).map(([id, plan]) => <option key={id} value={id}>{plan.name} : {plan.annualUsd} USD par an</option>)}
            </select>
            <p className="mt-3 text-body leading-6 text-gray-600 dark:text-gray-400">{PLANS[preferredPlan].features.join(" · ")}</p>
            <p className="mt-2 text-body leading-6 text-gray-600 dark:text-gray-400">Ce choix prépare votre souscription. Le paiement sera confirmé à l&apos;ouverture de votre exercice, avec votre code promo éventuel.</p>
          </div>}

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-normal text-gray-900 dark:text-white">Identité</h2>
                <p className="mt-1 text-body text-gray-600 dark:text-gray-400">
                  Ces informations servent à créer le compte principal.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <Label htmlFor="signup-pseudo">Pseudo <span className="text-error-500">*</span></Label>
                  <Input id="signup-pseudo" name="pseudo" autoComplete="username" required value={form.pseudo} onChange={(event) => updateField("pseudo", event.target.value)} error={Boolean(errors.pseudo)} hint={errors.pseudo} />
                </div>
                <div>
                  <Label htmlFor="signup-telephone">Téléphone <span className="text-error-500">*</span></Label>
                  <Input id="signup-telephone" name="telephone" type="tel" autoComplete="tel" required value={form.telephone} onChange={(event) => updateField("telephone", event.target.value)} error={Boolean(errors.telephone)} hint={errors.telephone} />
                </div>
              </div>
              <div>
                <Label htmlFor="signup-email">E-mail <span className="text-error-500">*</span></Label>
                <Input id="signup-email" name="email" autoComplete="email" required type="email" value={form.email} onChange={(event) => updateField("email", event.target.value)} error={Boolean(errors.email)} hint={errors.email} />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-normal text-gray-900 dark:text-white">Marque ou entreprise</h2>
                <p className="mt-1 text-body text-gray-600 dark:text-gray-400">
                  Présentez l&apos;activité et ajoutez les justificatifs disponibles.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <Label htmlFor="signup-designation">Désignation <span className="text-error-500">*</span></Label>
                  <Input id="signup-designation" name="designation" autoComplete="organization" required value={form.designation} onChange={(event) => updateField("designation", event.target.value)} error={Boolean(errors.designation)} hint={errors.designation} />
                </div>
                <div>
                  <Label htmlFor="signup-type">Type</Label>
                  <Select id="signup-type" name="type" options={tenantTypeOptions} defaultValue={form.type} onChange={(value) => updateField("type", value as TenantType)} />
                </div>
              </div>
              <div>
                <Label htmlFor="signup-description-title">Titre de présentation <span className="text-error-500">*</span></Label>
                <Input id="signup-description-title" name="descriptionTitle" required value={form.descriptionTitle} onChange={(event) => updateField("descriptionTitle", event.target.value)} error={Boolean(errors.descriptionTitle)} hint={errors.descriptionTitle} />
              </div>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Description <span className="text-error-500">*</span></span>
                <TextArea rows={5} value={form.descriptionContent} onChange={(value) => updateField("descriptionContent", value)} error={Boolean(errors.descriptionContent)} hint={errors.descriptionContent} />
              </label>
              <div>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Logo de la marque</span>
                  <FileInput accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={handleLogoUpload} disabled={isUploading} />
                </label>
                {form.logo && <p role="status" className="mt-2 text-body text-success-700 dark:text-success-400">Logo envoyé.</p>}
              </div>
              <div className="rounded-[22px] bg-gray-50 p-4 dark:bg-white/[0.03]">
                <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">Document facultatif</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input ariaLabel="Titre du document" placeholder="Titre du document" value={documentTitle} onChange={(event) => setDocumentTitle(event.target.value)} error={Boolean(errors.documentTitle)} hint={errors.documentTitle} />
                  <label className="block">
                    <span className="sr-only">Fichier du document</span>
                    <FileInput accept="image/png,image/jpeg,image/webp,application/pdf" onChange={handleDocumentUpload} disabled={isUploading} />
                  </label>
                </div>
                {documents.length > 0 && (
                  <ul className="mt-3 space-y-2 text-body text-gray-600 dark:text-gray-400">
                    {documents.map((document) => (
                      <li key={document.publicId}>{document.title}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-normal text-gray-900 dark:text-white">Sécurité</h2>
                <p className="mt-1 text-body text-gray-600 dark:text-gray-400">
                  Finalisez le mot de passe et vérifiez les informations.
                </p>
              </div>
              <div>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Photo de profil</span>
                  <FileInput accept="image/png,image/jpeg,image/webp" onChange={handlePhotoUpload} disabled={isUploading} />
                </label>
                {form.photo && <p role="status" className="mt-2 text-body text-success-700 dark:text-success-400">Photo envoyée.</p>}
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <Label htmlFor="signup-password">Mot de passe <span className="text-error-500">*</span></Label>
                  <div className="relative">
                    <Input id="signup-password" name="password" autoComplete="new-password" required type={showPassword ? "text" : "password"} value={form.password} onChange={(event) => updateField("password", event.target.value)} error={Boolean(errors.password)} className="pr-14" />
                    <PasswordToggle shown={showPassword} onToggle={() => setShowPassword((value) => !value)} />
                  </div>
                  <p className={`mt-1.5 text-xs ${errors.password ? "text-error-500" : "text-gray-500 dark:text-gray-400"}`}>
                    {errors.password || "8 caractères minimum, avec une majuscule, une minuscule et un chiffre."}
                  </p>
                </div>
                <div>
                  <Label htmlFor="signup-password-confirmation">Confirmation du mot de passe <span className="text-error-500">*</span></Label>
                  <Input id="signup-password-confirmation" name="passwordConfirmation" autoComplete="new-password" required type={showPassword ? "text" : "password"} value={form.passwordConfirmation} onChange={(event) => updateField("passwordConfirmation", event.target.value)} error={Boolean(errors.passwordConfirmation)} hint={errors.passwordConfirmation} />
                </div>
              </div>
              <div>
                <Label htmlFor="signup-code">Code de parrainage ou code promo</Label>
                <Input id="signup-code" name="code" autoComplete="off" value={form.code} onChange={(event) => updateField("code", event.target.value.toUpperCase())} placeholder="Exemple : ELMS3F9A2C" error={Boolean(errors.code)} hint={errors.code || "Facultatif. Donne droit à une réduction sur votre premier abonnement."} />
              </div>
              <div className="break-words rounded-[22px] bg-brand-25 p-4 text-sm text-gray-600 dark:bg-white/[0.03] dark:text-gray-400">
                <p className="font-medium text-gray-800 dark:text-white/90">{form.designation || "Marque non renseignée"}</p>
                <p>{form.pseudo} - {form.email} - {form.telephone}</p>
                <p>{documents.length} {documents.length > 1 ? "documents ajoutés" : "document ajouté"}.</p>
              </div>
            </div>
          )}

          {isUploading && (
            <p className="mt-5 text-body text-brand-600" role="status">
              <Spinner className="h-4 w-4" label="Envoi du fichier en cours…" />
            </p>
          )}
          {globalError && <FormError className="mt-5">{globalError}</FormError>}

          <div className="mt-6 flex items-center justify-between gap-3">
            <div>
              {step > 1 && (
                <button type="button" className={authButton.ghost} onClick={() => setStep((current) => current - 1)}>
                  Précédent
                </button>
              )}
            </div>
            {/* Clés distinctes : sans elles, « Suivant » devient le bouton d'envoi pendant son propre clic. */}
            {step < 3 ? (
              <button key="next" type="button" className={authButton.primary} onClick={nextStep} disabled={isUploading || isCheckingIdentity}>
                {isCheckingIdentity && <Spinner className="h-4 w-4" />}
                {isCheckingIdentity ? "Vérification…" : "Suivant"}
              </button>
            ) : (
              <button key="submit" type="submit" className={authButton.primary} disabled={isUploading || isPending}>
                {isPending && <Spinner className="h-4 w-4" />}
                {isPending ? "Création…" : "Créer le compte"}
              </button>
            )}
          </div>
        </form>

        <p className="mt-6 text-center text-sm text-gray-600 dark:text-gray-400">
          Vous avez déjà un compte ?{" "}
          <Link href="/signin" className={authLink}>
            Se connecter
          </Link>
        </p>
    </AuthPanel>
  );
}
