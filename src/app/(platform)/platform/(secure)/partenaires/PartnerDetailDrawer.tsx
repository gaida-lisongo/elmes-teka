"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { updatePartnerDetails, updatePartnerStatus, type PartnerInput, type PartnerRow } from "@/actions/partners.actions";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { Drawer } from "@/components/ui/drawer";
import PartnerAccountSection from "./PartnerAccountSection";
import { PARTNER_STATUS_LABELS, PARTNER_TYPE_LABELS } from "@/lib/partners/constants";
import { PARTNER_STATUSES, PARTNER_TYPES, type IPartner } from "@/lib/partners/constants";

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

const toForm = (p: PartnerRow): PartnerInput => ({
  institutionName: p.institutionName,
  type: p.type,
  bccAgrement: p.bccAgrement,
  contactName: p.contactName,
  contactEmail: p.contactEmail,
  contactPhone: p.contactPhone,
  notes: p.notes,
});

export default function PartnerDetailDrawer({ partner, onClose }: { partner: PartnerRow | null; onClose: () => void }) {
  const router = useRouter();
  const [form, setForm] = useState<PartnerInput>(() => (partner ? toForm(partner) : emptyForm()));
  const [status, setStatus] = useState<IPartner["status"]>(partner?.status ?? "EN_ATTENTE");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  // L'état est initialisé depuis `partner` : le parent remonte ce composant (prop key) à chaque partenaire ouvert.
  const update = (field: keyof PartnerInput, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
  };

  const submit = async () => {
    if (!partner) return;
    setSaving(true);
    setMessage("");
    const detailsRes = await updatePartnerDetails(partner.id, form);
    if (!detailsRes.success) {
      setSaving(false);
      setMessage(detailsRes.message);
      if (detailsRes.errors) setErrors(detailsRes.errors);
      return;
    }
    const statusRes = status !== partner.status ? await updatePartnerStatus(partner.id, status) : null;
    setSaving(false);
    if (statusRes && !statusRes.success) {
      setMessage(statusRes.message);
      return;
    }
    onClose();
    router.refresh();
  };

  return (
    <Drawer
      loading={saving}
      isOpen={partner !== null}
      onClose={onClose}
      size="lg"
      title={partner ? partner.institutionName : "Partenaire"}
      description="Modifiez le statut, les notes ou corrigez les informations de ce partenaire."
    >
      {partner && (
        <div className="space-y-4">
          <div>
            <Label>Statut</Label>
            <select className={selectClass} value={status} onChange={(e) => setStatus(e.target.value as IPartner["status"])}>
              {PARTNER_STATUSES.map((s) => (
                <option key={s} value={s}>{PARTNER_STATUS_LABELS[s]}</option>
              ))}
            </select>
          </div>

          <div>
            <Label>Nom de l&apos;institution *</Label>
            <Input value={form.institutionName} onChange={(e) => update("institutionName", e.target.value)} error={!!errors.institutionName} hint={errors.institutionName} />
          </div>

          <div>
            <Label>Type d&apos;institution *</Label>
            <select className={selectClass} value={form.type} onChange={(e) => update("type", e.target.value)}>
              {PARTNER_TYPES.map((t) => (
                <option key={t} value={t}>{PARTNER_TYPE_LABELS[t]}</option>
              ))}
            </select>
          </div>

          <div>
            <Label>Numéro d&apos;agrément BCC</Label>
            <Input value={form.bccAgrement} onChange={(e) => update("bccAgrement", e.target.value)} />
          </div>

          <div>
            <Label>Nom du contact *</Label>
            <Input value={form.contactName} onChange={(e) => update("contactName", e.target.value)} error={!!errors.contactName} hint={errors.contactName} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Email du contact</Label>
              <Input type="email" value={form.contactEmail} onChange={(e) => update("contactEmail", e.target.value)} error={!!errors.contactEmail} hint={errors.contactEmail} />
            </div>
            <div>
              <Label>Téléphone du contact</Label>
              <Input value={form.contactPhone} onChange={(e) => update("contactPhone", e.target.value)} error={!!errors.contactPhone} hint={errors.contactPhone} />
            </div>
          </div>

          <div>
            <Label>Notes internes</Label>
            <TextArea rows={4} value={form.notes} onChange={(v) => update("notes", v)} placeholder="Contexte de la mise en relation, remarques..." />
          </div>

          {message && <p className="text-sm text-error-500">{message}</p>}

          <PartnerAccountSection partner={partner} />

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={onClose}>Annuler</Button>
            <Button onClick={submit} loading={saving}>{saving ? "Enregistrement..." : "Enregistrer"}</Button>
          </div>
        </div>
      )}
    </Drawer>
  );
}
