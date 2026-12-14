"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { archivePromotion, initiatePromotionRecharge, removePromotionFromAllCustomers, sendPromotionSmsToCustomers, verifyPromotionRecharge } from "@/actions/promotions.actions";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import EmptyState from "@/components/common/EmptyState";
import { MoneyTotals } from "@/components/common/ArgentSummary";
import Money from "@/components/common/Money";
import ResourcePageShell from "@/components/common/ResourcePageShell";
import { Drawer } from "@/components/ui/drawer";

export default function PromotionAudienceClient({ initialData }: { initialData: any }) {
  const router = useRouter(); const params = useSearchParams(); const { promotion, items } = initialData;
  const [rechargeOpen, setRechargeOpen] = useState(false); const [step, setStep] = useState(1); const [credits, setCredits] = useState(30); const [phone, setPhone] = useState(""); const [orderNumber, setOrderNumber] = useState("");
  const [selected, setSelected] = useState<string[]>([]); const [template, setTemplate] = useState("Bonjour {{name}}, profitez de la promotion {{promotion}} avec le code {{code}} et une réduction de {{reduction}}%."); const [message, setMessage] = useState(""); const [report, setReport] = useState<any>(null); const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<{ sent: number; failed: number; total: number; current: string; logs: Array<{ name: string; phone: string; success: boolean; msg: string }> } | null>(null);
  const navigatePage = (page: number) => { const query = new URLSearchParams(params.toString()); query.set("page", String(page)); router.push(`/clients/${promotion.code}?${query.toString()}`); };
  const initiate = async () => { setLoading(true); const result = await initiatePromotionRecharge({ promotionId: promotion.id, credits, phone }); setLoading(false); setMessage(result.message); if (result.success) { setOrderNumber(result.data.orderNumber); setStep(2); router.refresh(); } };
  const verify = async () => { setLoading(true); const result = await verifyPromotionRecharge(promotion.id, orderNumber); setLoading(false); setMessage(result.message); if (result.success) { setRechargeOpen(false); router.refresh(); } };
  const send = async () => {
    if (!selected.length || !confirm(`Envoyer la promotion à ${selected.length} client(s) ?`)) return;
    setLoading(true);
    setReport(null);
    setProgress({ sent: 0, failed: 0, total: selected.length, current: "", logs: [] });
    setMessage("");

    let sent = 0;
    let failed = 0;
    const logs: Array<{ name: string; phone: string; success: boolean; msg: string }> = [];

    for (const customerId of selected) {
      const client = items.find((c: any) => c.id === customerId);
      const name = client?.name ?? "Client";
      const phoneDisplay = client?.phone ?? "—";

      setProgress((prev) => prev ? { ...prev, current: name, sent, failed } : null);

      try {
        const result = await sendPromotionSmsToCustomers({
          promotionId: promotion.id,
          customerIds: [customerId],
          message: template,
        });

        if (result.success && result.data && result.data.sent > 0) {
          sent++;
          logs.push({ name, phone: phoneDisplay, success: true, msg: "Envoyé" });
        } else {
          failed++;
          const reason = result.message || "Échec";
          logs.push({ name, phone: phoneDisplay, success: false, msg: reason });
        }
      } catch {
        failed++;
        logs.push({ name, phone: phoneDisplay, success: false, msg: "Erreur réseau" });
      }

      setProgress((prev) => prev ? { ...prev, sent, failed, logs: [...logs] } : null);
    }

    setLoading(false);
    setProgress(null);
    setReport({ totalRequested: selected.length, sent, failed, skipped: 0, results: logs });
    setSelected([]);
    setMessage(sent > 0 ? `${sent} SMS envoyé(s), ${failed} échec(s).` : "Aucun SMS envoyé.");
    router.refresh();
  };
  const toggleAll = () => setSelected(selected.length === initialData.selectionIds.length ? [] : initialData.selectionIds);
  const noCredits = (promotion.credits ?? 0) <= 0;
  const tooFewCredits = !noCredits && selected.length > promotion.credits;
  const stats = promotion.smsStats ?? { sent: 0, failed: 0, skipped: 0 };

  return <>
    <section className="mb-6 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]">
      <p className="text-body font-semibold text-brand-500">Promotion {promotion.code}</p>
      <h1 className="mt-1 text-page font-bold text-brand-800 dark:text-white">{promotion.designation}</h1>
      {promotion.description && <p className="mt-2 max-w-3xl whitespace-pre-line text-body text-gray-600 dark:text-gray-400">{promotion.description}</p>}
      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Réduction" value={`${promotion.reduction} %`} />
        <Stat label="Produits achetés (seuil)" value={promotion.commandes} />
        <Stat label="Clients concernés" value={initialData.total} />
        <Stat label="Déjà associés" value={initialData.metrics?.associatedClients ?? 0} />
        <Stat label="Crédits SMS restants" value={promotion.credits} />
        <Stat label="SMS confirmés" value={stats.sent} />
        <Stat label="Échecs d'envoi" value={stats.failed} />
      </dl>
      {initialData.metrics?.usage?.length > 0 && (
        <div className="mt-4 text-body text-gray-600 dark:text-gray-400">
          <p className="font-medium text-gray-800 dark:text-white/90">Utilisation de la promotion</p>
          <ul className="mt-1 space-y-1">
            {initialData.metrics.usage.map((item: any) => (
              <li key={item.currency} className="tabular-nums">
                {item.orders} commande(s), ventes <Money amount={item.revenue} currency={item.currency} />, réductions accordées <Money amount={item.discounts} currency={item.currency} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
    <ResourcePageShell title="Diffusion de la promotion" description="Cochez les clients éligibles puis envoyez-leur un message personnalisé."
      toolbar={<div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <form className="w-full sm:min-w-60 sm:flex-1 sm:w-auto"><Input name="search" ariaLabel="Rechercher un client" placeholder="Nom, téléphone ou matricule…" /></form>
          <button type="button" onClick={toggleAll} className="min-h-11 rounded-lg border border-gray-300 px-4 py-2 text-body dark:border-gray-700">{selected.length === initialData.selectionIds.length && selected.length ? "Tout désélectionner" : `Sélectionner les résultats (${initialData.selectionIds.length}/50 max.)`}</button>
          <button type="button" onClick={() => { setStep(1); setMessage(""); setRechargeOpen(true); }} className="min-h-11 rounded-lg border border-brand-500 px-4 py-2 text-body font-medium text-brand-500">Recharger</button>
        </div>
        <div>
          <Label htmlFor="promo-sms">Message SMS</Label>
          <textarea id="promo-sms" rows={3} value={template} onChange={(event) => setTemplate(event.target.value)} className="w-full rounded-lg border border-gray-300 px-4 py-3 text-body dark:border-gray-700 dark:bg-gray-900" />
          <p className="mt-1 text-body text-gray-500">Variables disponibles : {"{{name}}"} (nom du client), {"{{promotion}}"} (nom de la promotion), {"{{code}}"} (code), {"{{reduction}}"} (pourcentage de réduction).</p>
        </div>
        {noCredits && (
          <p role="alert" className="rounded-lg border border-error-200 bg-error-50 p-3 text-body text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
            Crédits insuffisants : cette promotion n&apos;a plus de crédits SMS. Appuyez sur « Recharger » pour pouvoir envoyer le message (1 crédit par client).
          </p>
        )}
        {tooFewCredits && (
          <p role="alert" className="rounded-lg border border-error-200 bg-error-50 p-3 text-body text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
            Crédits insuffisants : {selected.length} client(s) sélectionné(s) pour {promotion.credits} crédit(s). Retirez des clients ou rechargez.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={loading || !selected.length || promotion.status !== "ACTIVE" || noCredits || tooFewCredits} onClick={send} className="min-h-11 rounded-lg bg-brand-500 px-4 py-2 text-body font-medium text-white disabled:opacity-50">{loading ? "Envoi en cours…" : `Envoyer à ${selected.length} client(s)`}</button>
          <button type="button" onClick={async () => { if (confirm("Retirer cette promotion de tous les clients ?")) { const result = await removePromotionFromAllCustomers(promotion.id); setMessage(result.message); router.refresh(); } }} className="min-h-11 rounded-lg border border-gray-300 px-4 py-2 text-body dark:border-gray-700">Retirer de tous les clients</button>
          <button type="button" onClick={async () => { if (confirm(`Archiver la promotion ${promotion.designation} et retirer toutes ses associations ?`)) { const result = await archivePromotion(promotion.id); if (result.success) router.push("/clients"); else setMessage(result.message); } }} className="min-h-11 rounded-lg border border-error-500 px-4 py-2 text-body text-error-500">Archiver</button>
        </div>
      </div>}
      content={
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <table className="w-full min-w-[720px] text-body">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-left text-gray-600 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400">
                <th scope="col" className="px-4 py-3 font-medium">Client</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Produits achetés</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Ventes</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Total des achats</th>
                <th scope="col" className="px-4 py-3 font-medium">Dernier achat</th>
                <th scope="col" className="px-4 py-3 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {items.map((client: any) => {
                const lastDate = client.derniereCommande ? new Date(client.derniereCommande) : null;
                const daysInactive = lastDate ? Math.floor((Date.now() - lastDate.getTime()) / 86400000) : null;
                return (
                  <tr key={client.id} className="bg-white dark:bg-transparent">
                    <td className="px-4 py-1">
                      <label className="flex min-h-11 cursor-pointer items-center gap-3">
                        <input type="checkbox" checked={selected.includes(client.id)} disabled={client.associated} onChange={() => setSelected((current) => current.includes(client.id) ? current.filter((id) => id !== client.id) : [...current, client.id])} className="size-5 shrink-0" />
                        <span>
                          <span className="block font-medium text-gray-900 dark:text-white">{client.name}</span>
                          <span className="block text-gray-500">{client.phone} · {client.matricule}</span>
                        </span>
                      </label>
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">{client.commandes}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{client.ventes}</td>
                    <td className="px-4 py-2 text-right font-medium tabular-nums"><MoneyTotals lines={client.chiffreAffaires ?? []} /></td>
                    <td className="px-4 py-2 tabular-nums text-gray-600 dark:text-gray-400">
                      {lastDate ? lastDate.toLocaleDateString("fr-FR") : "—"}
                      {daysInactive !== null && daysInactive > 30 && <span className="block text-warning-700 dark:text-warning-400">Inactif depuis {daysInactive} jours</span>}
                    </td>
                    <td className="px-4 py-2">{client.associated ? "Déjà associé" : "Éligible"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>}
      emptyState={!items.length ? <EmptyState title="Aucun client concerné" description="Aucun client ne remplit encore les critères de cette promotion (nombre de produits achetés)." /> : undefined}
      pagination={<div className="flex items-center justify-between p-4"><button type="button" disabled={initialData.page <= 1} onClick={() => navigatePage(initialData.page - 1)} className="min-h-11 rounded-lg border border-gray-300 px-4 py-2 text-body disabled:opacity-40 dark:border-gray-700">Précédent</button><span className="text-body">Page {initialData.page} sur {initialData.totalPages}</span><button type="button" disabled={initialData.page >= initialData.totalPages} onClick={() => navigatePage(initialData.page + 1)} className="min-h-11 rounded-lg border border-gray-300 px-4 py-2 text-body disabled:opacity-40 dark:border-gray-700">Suivant</button></div>}
    />
    {progress && (
      <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50 p-4 dark:border-brand-800 dark:bg-brand-500/5" role="status">
        <div className="mb-3 flex items-center justify-between">
          <strong className="text-body text-brand-700 dark:text-brand-300">
            Envoi en cours : {progress.sent}/{progress.total}
          </strong>
          <span className="text-body text-brand-500">{progress.current}</span>
        </div>
        <div className="mb-2 h-2 w-full overflow-hidden rounded-full bg-brand-200 dark:bg-brand-800">
          <div
            className="h-full rounded-full bg-brand-500 transition-all duration-300"
            style={{ width: `${Math.round(((progress.sent + progress.failed) / progress.total) * 100)}%` }}
          />
        </div>
        <div className="max-h-40 space-y-1 overflow-y-auto">
          {progress.logs.map((log, i) => (
            <div key={i} className="flex flex-wrap items-center gap-x-2 text-body">
              <span className={log.success ? "text-success-500" : "text-error-500"}>
                {log.success ? "Envoyé" : "Échec"}
              </span>
              <span className="text-gray-700 dark:text-gray-300">{log.name}</span>
              <span className="text-gray-500">{log.phone}</span>
              <span className="text-gray-500">— {log.msg}</span>
            </div>
          ))}
        </div>
      </div>
    )}
    {report && <div className="mt-4 rounded-xl border border-gray-200 p-4 text-body dark:border-gray-800"><strong>{report.totalRequested} client(s) sélectionné(s)</strong><p>{report.sent} SMS confirmé(s), {report.failed} échec(s), {report.skipped} déjà associé(s).</p></div>}
    {message && !rechargeOpen && <p role="status" className="mt-4 rounded-lg bg-gray-100 p-3 text-body dark:bg-gray-800">{message}</p>}
    <Drawer loading={loading} isOpen={rechargeOpen} onClose={() => setRechargeOpen(false)} title="Recharger les crédits SMS" description="30 crédits coûtent 2 USD. Les crédits sont ajoutés après vérification FlexPay.">
      <div className="space-y-5">
        <p className="text-body text-gray-600 dark:text-gray-400">Étape {step} sur 2 : {step === 1 ? "choisir le nombre de messages et payer" : "vérifier le paiement"}</p>
        {step === 1 ? <>
          <div>
            <Label htmlFor="recharge-credits">Nombre de messages</Label>
            <Input id="recharge-credits" type="number" min="30" step={30} value={credits} onChange={(event) => setCredits(Number(event.target.value))} />
            <p className="mt-1 text-body text-gray-500">Montant : <Money amount={(credits / 30) * 2} currency="USD" nativeOnly /> (par paquets de 30 messages)</p>
          </div>
          <div>
            <Label htmlFor="recharge-phone">Numéro Mobile Money</Label>
            <Input id="recharge-phone" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
          </div>
          <button type="button" disabled={loading || credits < 30 || credits % 30 !== 0} onClick={initiate} className="min-h-11 rounded-lg bg-brand-500 px-4 py-2.5 text-body text-white disabled:opacity-50">Initier le paiement</button>
        </> : <>
          <p className="rounded-lg bg-gray-50 p-4 text-body dark:bg-gray-800">Numéro de commande : <strong>{orderNumber}</strong></p>
          <button type="button" disabled={loading} onClick={verify} className="min-h-11 rounded-lg bg-brand-500 px-4 py-2.5 text-body text-white disabled:opacity-50">Vérifier le paiement</button>
        </>}
        {message && <p className="text-body">{message}</p>}
      </div>
    </Drawer>
  </>;
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded-xl border border-gray-200 px-4 py-3 dark:border-gray-800"><dt className="text-body text-gray-500">{label}</dt><dd className="text-value font-semibold tabular-nums text-brand-800 dark:text-white">{value}</dd></div>;
}
