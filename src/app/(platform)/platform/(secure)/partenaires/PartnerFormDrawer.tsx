"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createPartner, type PartnerInput } from "@/actions/partners.actions";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { Drawer } from "@/components/ui/drawer";
import { PARTNER_TYPE_LABELS } from "@/lib/partners/constants";
import { PARTNER_TYPES } from "@/lib/partners/constants";

const STEPS = [
  { title: "Institution", hint: "Le nom de l'institution, son type et son numéro d'agrément BCC.", fields: ["institutionName", "type", "bccAgrement"] },
  { title: "Contact", hint: "La personne à contacter pour la mise en relation avec ELMES.", fields: ["contactName", "contactEmail", "contactPhone"] },
  { title: "Récapitulatif", hint: "Vérifiez les informations avant de créer le compte partenaire.", fields: [] },
] as const;

const selectClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

const emptyForm = (): PartnerInput => ({
  institutionName: "",
  type: "IMF",
  bccAgrement: "",
  contactName: "",
  contactEmail: "",
  contactPhone: "",
  notes: "",
});

export default function PartnerFormDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<PartnerInput>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const update = (field: keyof PartnerInput, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
  };

  const validateStep = () => {
    const next: Record<string, string> = {};
    if (step === 0) {
      if (form.institutionName.trim().length < 2) next.institutionName = "Nom de l'institution obligatoire.";
      if (!PARTNER_TYPES.includes(form.type as (typeof PARTNER_TYPES)[number])) next.type = "Choisissez un type.";
    } else if (step === 1) {
      if (form.contactName.trim().length < 2) next.contactName = "Nom du contact obligatoire.";
      if (!form.contactEmail.trim() && !form.contactPhone.trim()) {
        next.contactPhone = "Indiquez au moins un email ou un téléphone.";
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (!validateStep()) return;
    setSaving(true);
    setMessage("");
    const res = await createPartner(form);
    setSaving(false);
    if (!res.success) {
      setMessage(res.message);
      if (res.errors) {
        setErrors(res.errors);
        const first = STEPS.findIndex((s) => s.fields.some((f) => res.errors?.[f]));
        if (first >= 0) setStep(first);
      }
      return;
    }
    onClose();
    setForm(emptyForm());
    setStep(0);
    router.refresh();
  };

  return (
    <Drawer
      loading={saving}
      isOpen={open}
      onClose={onClose}
      size="lg"
      title="Initialiser un partenaire"
      description={STEPS[step].hint}
    >
      <div className="mb-5">
        <div className="mb-2 flex justify-between text-xs font-medium text-gray-500">
          <span>Étape {step + 1} sur {STEPS.length} · {STEPS[step].title}</span>
          <span>{Math.round(((step + 1) / STEPS.length) * 100)}%</span>
        </div>
        <div className="h-1.5 rounded-full bg-gray-100 dark:bg-gray-800">
          <div className="h-1.5 rounded-full bg-brand-500 transition-all" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
      </div>

      <div className="space-y-4">
        {step === 0 && (
          <>
            <div>
              <Label>Nom de l&apos;institution *</Label>
              <Input
                value={form.institutionName}
                onChange={(e) => update("institutionName", e.target.value)}
                placeholder="Ex. Coopérative d'épargne et de crédit ..."
                error={!!errors.institutionName}
                hint={errors.institutionName}
              />
            </div>
            <div>
              <Label>Type d&apos;institution *</Label>
              <select className={selectClass} value={form.type} onChange={(e) => update("type", e.target.value)}>
                {PARTNER_TYPES.map((t) => (
                  <option key={t} value={t}>{PARTNER_TYPE_LABELS[t]}</option>
                ))}
              </select>
              {errors.type && <p className="mt-1.5 text-xs text-error-500">{errors.type}</p>}
            </div>
            <div>
              <Label>Numéro d&apos;agrément BCC</Label>
              <Input
                value={form.bccAgrement}
                onChange={(e) => update("bccAgrement", e.target.value)}
                placeholder="à vérifier"
                hint="Laissez vide si l'agrément n'a pas encore été vérifié."
              />
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div>
              <Label>Nom du contact *</Label>
              <Input
                value={form.contactName}
                onChange={(e) => update("contactName", e.target.value)}
                placeholder="Nom et prénom"
                error={!!errors.contactName}
                hint={errors.contactName}
              />
            </div>
            <div>
              <Label>Email du contact</Label>
              <Input
                type="email"
                value={form.contactEmail}
                onChange={(e) => update("contactEmail", e.target.value)}
                placeholder="contact@institution.cd"
                error={!!errors.contactEmail}
                hint={errors.contactEmail}
              />
            </div>
            <div>
              <Label>Téléphone du contact</Label>
              <Input
                value={form.contactPhone}
                onChange={(e) => update("contactPhone", e.target.value)}
                placeholder="+243 ..."
                error={!!errors.contactPhone}
                hint={errors.contactPhone}
              />
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="space-y-3 rounded-xl border border-gray-100 bg-gray-50 p-4 text-sm dark:border-gray-800 dark:bg-white/[0.02]">
              <div className="flex justify-between gap-4"><span className="text-gray-500">Institution</span><span className="font-medium text-gray-800 dark:text-white/90">{form.institutionName || "—"}</span></div>
              <div className="flex justify-between gap-4"><span className="text-gray-500">Type</span><span className="font-medium text-gray-800 dark:text-white/90">{PARTNER_TYPE_LABELS[form.type as (typeof PARTNER_TYPES)[number]] ?? form.type}</span></div>
              <div className="flex justify-between gap-4"><span className="text-gray-500">Agrément BCC</span><span className="font-medium text-gray-800 dark:text-white/90">{form.bccAgrement || "à vérifier"}</span></div>
              <div className="flex justify-between gap-4"><span className="text-gray-500">Contact</span><span className="font-medium text-gray-800 dark:text-white/90">{form.contactName || "—"}</span></div>
              <div className="flex justify-between gap-4"><span className="text-gray-500">Email</span><span className="font-medium text-gray-800 dark:text-white/90">{form.contactEmail || "—"}</span></div>
              <div className="flex justify-between gap-4"><span className="text-gray-500">Téléphone</span><span className="font-medium text-gray-800 dark:text-white/90">{form.contactPhone || "—"}</span></div>
            </div>
            <div>
              <Label>Notes internes</Label>
              <TextArea rows={3} value={form.notes} onChange={(v) => update("notes", v)} placeholder="Contexte de la mise en relation, remarques..." />
            </div>
          </>
        )}

        {message && <p className="text-sm text-error-500">{message}</p>}

        <div className="flex justify-between gap-3 pt-2">
          {step > 0 ? <Button variant="outline" onClick={() => setStep(step - 1)}>Précédent</Button> : <span />}
          {step < STEPS.length - 1 ? (
            <Button onClick={() => validateStep() && setStep(step + 1)}>Suivant</Button>
          ) : (
            <Button onClick={submit} loading={saving}>{saving ? "Création..." : "Créer le partenaire"}</Button>
          )}
        </div>
      </div>
    </Drawer>
  );
}
