"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { useAdminShell } from "@/context/AdminShellContext";
import { Drawer } from "@/components/ui/drawer";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { Avatar, PageHeader, Panel, StatusPill, cx, pillButton } from "@/components/console/ui";
import { uploadToCloudinary } from "@/actions/cloudinary.actions";
import { updateProfile } from "@/actions/profile.actions";
import type { ReferralSummary } from "@/lib/payments/pricing";
import { BoxIcon, CheckCircleIcon, CloseLineIcon, EnvelopeIcon, FolderIcon, LockIcon, PencilIcon, PlusIcon, UserIcon } from "@/icons";
import ReferralSection, { type ReferralRules } from "./ReferralSection";

interface Props {
  /** Parrainage du tenant ; null pour un vendeur (ou si le résumé n'a pas pu être chargé). */
  referral: ReferralSummary | null;
  planName: string | null;
  rules: ReferralRules;
}

export default function ProfileClient({ referral, planName, rules }: Props) {
  const router = useRouter();
  const { user, account } = useAdminShell();
  const isTenant = account.type === "TENANT";

  const [open, setOpen] = useState(false);
  const [pseudo, setPseudo] = useState(user.pseudo || "");
  const [email, setEmail] = useState(user.email || "");
  const [telephone, setTelephone] = useState(user.telephone || "");
  const [photoUrl, setPhotoUrl] = useState<string | null>(user.photo || null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);

  const openEdit = () => {
    setPseudo(user.pseudo || "");
    setEmail(user.email || "");
    setTelephone(user.telephone || "");
    setPhotoUrl(user.photo || null);
    setMessage("");
    setOpen(true);
  };

  const handlePhotoUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", "elmes-teka/users");
    const result = await uploadToCloudinary(formData);
    if (result.success) {
      setPhotoUrl(result.url);
      setMessage("");
    } else {
      setMessage(result.error || "Échec de l'envoi de la photo.");
    }
    setUploading(false);
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setMessage("");
    setSaved(false);
    const result = await updateProfile({ pseudo, email, telephone, photo: photoUrl });
    setSaving(false);
    if (result.success) {
      setSaved(true);
      setOpen(false);
      router.refresh();
    } else {
      setMessage(result.message);
    }
  };

  const rows = [
    { label: "Email", value: user.email || "Non renseigné", icon: <EnvelopeIcon /> },
    { label: "Téléphone", value: user.telephone || "Non renseigné", icon: <UserIcon /> },
    { label: "Matricule", value: user.matricule, icon: <LockIcon />, mono: true },
    isTenant
      ? { label: "Entreprise", value: account.designation || "—", icon: <FolderIcon /> }
      : { label: "Boutique", value: account.storeDesignation || "—", icon: <BoxIcon /> },
  ];

  const photo = (url: string | null, size: string) =>
    url ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt="Photo de profil" className={cx("shrink-0 rounded-full object-cover", size)} />
    ) : (
      <span className={cx("flex shrink-0 overflow-hidden rounded-full", size, "[&>span]:h-full [&>span]:w-full [&>span]:text-xl")}>
        <Avatar name={user.pseudo || user.matricule} seed={user.id} size="lg" />
      </span>
    );

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        crumbs={[{ label: "Tableau de bord", href: "/dashboard" }, { label: "Mon compte" }, { label: "Profil" }]}
        eyebrow={isTenant ? "Espace entrepreneur" : "Espace vendeur"}
        title="Mon profil"
        subtitle={isTenant ? "Vos coordonnées, votre plan et votre parrainage." : "Vos coordonnées et votre boutique."}
        actions={
          <button type="button" onClick={openEdit} className={pillButton.primary}>
            <span className={pillButton.primaryIcon}>
              <PencilIcon aria-hidden="true" />
            </span>
            Modifier mes informations
          </button>
        }
      />

      {saved && (
        <p role="status" className="platform-rise flex items-center gap-2 rounded-[20px] bg-success-50 px-4 py-3 text-sm text-success-700 ring-1 ring-inset ring-success-200 dark:bg-success-500/10 dark:text-success-400 dark:ring-success-500/20">
          <CheckCircleIcon aria-hidden="true" className="h-4 w-4 shrink-0" />
          Modifications enregistrées.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Carte profil */}
        <Panel index={1} className="lg:col-span-4">
          <div className="flex flex-col items-center text-center">
            {photo(user.photo || null, "h-24 w-24")}
            <p className="mt-4 text-lg text-gray-900 dark:text-white">{user.pseudo || "Sans pseudo"}</p>
            <p className="font-mono text-[13px] text-gray-500 dark:text-gray-400">{user.matricule}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <StatusPill tone="brand" dot={false}>
                {isTenant ? "Gérant" : "Vendeur"}
              </StatusPill>
              {isTenant && (planName ? <StatusPill tone="success">Plan {planName}</StatusPill> : <StatusPill tone="warning">Aucun plan actif</StatusPill>)}
            </div>
            <button type="button" onClick={openEdit} className={cx(pillButton.ghost, "mt-5")}>
              Changer la photo
            </button>
          </div>
        </Panel>

        {/* Coordonnées */}
        <Panel index={2} className="lg:col-span-8" title="Informations personnelles" subtitle="Utilisées pour vous joindre et sur vos documents.">
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {rows.map((r) => (
              <li key={r.label} className="flex items-center gap-3 rounded-2xl bg-gray-50 px-3 py-3 dark:bg-white/[0.03]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-gray-500 dark:bg-white/10 dark:text-gray-300 [&_svg]:h-4 [&_svg]:w-4">{r.icon}</span>
                <div className="min-w-0">
                  <p className="text-xs text-gray-500 dark:text-gray-400">{r.label}</p>
                  <p className={cx("truncate text-sm text-gray-900 dark:text-white", r.mono && "font-mono text-[13px]")}>{r.value}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">Le matricule sert à la connexion : il ne peut pas être modifié.</p>
        </Panel>
      </div>

      {isTenant && referral && <ReferralSection referral={referral} rules={rules} index={3} />}

      {/* Modification du profil */}
      <Drawer isOpen={open} onClose={() => setOpen(false)} loading={saving} title="Modifier mes informations" description="Pseudo, coordonnées et photo de profil.">
        <div className="space-y-5">
          <div className="flex items-center gap-4 rounded-2xl bg-gray-50 p-4 dark:bg-white/[0.03]">
            {photo(photoUrl, "h-16 w-16")}
            <div className="min-w-0 flex-1">
              <p className="text-sm text-gray-900 dark:text-white">Photo de profil</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{uploading ? "Envoi en cours…" : "JPG ou PNG, enregistrée avec le formulaire."}</p>
            </div>
            <label className={cx(pillButton.ghost, "cursor-pointer px-4", uploading && "pointer-events-none opacity-50")}>
              <PlusIcon aria-hidden="true" className="h-4 w-4" />
              <span className="hidden sm:inline">Choisir</span>
              <span className="sr-only sm:hidden">Choisir une photo</span>
              <input type="file" accept="image/*" className="sr-only" onChange={handlePhotoUpload} disabled={uploading} />
            </label>
          </div>

          <div>
            <Label htmlFor="profile-pseudo">Pseudo</Label>
            <Input id="profile-pseudo" value={pseudo} onChange={(e) => setPseudo(e.target.value)} placeholder="Votre pseudo" />
          </div>
          <div>
            <Label htmlFor="profile-email">Email</Label>
            <Input id="profile-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.com" />
          </div>
          <div>
            <Label htmlFor="profile-phone">Téléphone</Label>
            <Input id="profile-phone" value={telephone} onChange={(e) => setTelephone(e.target.value)} placeholder="+243…" />
          </div>
          <div>
            <Label htmlFor="profile-matricule">Matricule</Label>
            <Input id="profile-matricule" value={user.matricule} disabled className="opacity-60" />
          </div>

          {message && (
            <div className="flex items-center gap-2 rounded-2xl bg-error-50 p-3 text-sm text-error-600 dark:bg-error-500/10 dark:text-error-400">
              <CloseLineIcon aria-hidden="true" className="h-4 w-4 shrink-0" />
              {message}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setOpen(false)} disabled={saving} className={pillButton.ghost + " justify-center"}>
              Annuler
            </button>
            <button type="button" onClick={handleSave} disabled={saving || uploading} className={cx(pillButton.primary, "justify-center pl-5")}>
              {saving ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </div>
      </Drawer>
    </div>
  );
}
