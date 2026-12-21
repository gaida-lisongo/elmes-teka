import type { InvoiceData } from "@/actions/invoice.actions";
import { formatMoneyText, isCurrency } from "@/lib/utils/money";

/** Échappe les textes saisis (client, articles) avant de les injecter dans le document imprimé. */
const esc = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/**
 * Facture imprimable (« Enregistrer en PDF » du navigateur), ouverte dans une fenêtre à part.
 * Montants dans la devise d'origine de chaque ligne, sans conversion.
 * Mise en page en grille CSS (pas de tableau HTML), identique à l'impression.
 */
export function printInvoice(d: InvoiceData) {
  const money = (amount: number, currency: string): string =>
    isCurrency(currency) ? formatMoneyText({ amount, currency }) : String(amount);
  const currencyName = d.currency === "USD" ? "Dollars américains (USD)" : "Francs congolais (CDF)";

  const linesHtml = d.lines
    .map(
      (l) => `
      <div class="row">
        <div>${esc(l.designation)}${l.code ? ` <span class="code">(${esc(l.code)})</span>` : ""}</div>
        <div class="center">${l.qte}</div>
        <div class="right">${money(l.unitPrice, l.currency)}</div>
        <div class="center">${l.reduction}%</div>
        <div class="right">${money(l.total, l.currency)}</div>
      </div>`,
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Facture ${esc(d.reference)}</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; color: #374151; background: #f9fafb; padding: 40px; }
  .invoice { max-width: 800px; margin: 0 auto; background: #fff; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,.08); overflow: hidden; }
  .header { background: #f3f4f6; padding: 28px 32px; border-bottom: 1px solid #e5e7eb; }
  .header h1 { font-size: 22px; font-weight: 700; color: #111827; }
  .header .ref { font-size: 14px; color: #6b7280; margin-top: 4px; }
  .info { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; padding: 24px 32px; border-bottom: 1px solid #f3f4f6; }
  .info h3 { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: #9ca3af; margin-bottom: 6px; }
  .info p { font-size: 13px; color: #4b5563; line-height: 1.5; }
  .row { display: grid; grid-template-columns: 1fr 60px 130px 70px 130px; gap: 8px; padding: 12px 32px; font-size: 13px; border-bottom: 1px solid #f3f4f6; }
  .row.head { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: #9ca3af; background: #fafafa; border-bottom: 1px solid #e5e7eb; }
  .center { text-align: center; }
  .right { text-align: right; }
  .code { color: #9ca3af; font-size: 12px; }
  .totals { padding: 20px 32px; }
  .totals .line { display: flex; justify-content: flex-end; align-items: center; gap: 12px; padding: 4px 0; font-size: 13px; color: #6b7280; }
  .totals .line.total { font-size: 16px; font-weight: 700; color: #111827; border-top: 1px solid #e5e7eb; margin-top: 8px; padding-top: 12px; }
  .totals .line.total .val { font-size: 18px; }
  .footer { background: #f9fafb; padding: 20px 32px; text-align: center; border-top: 1px solid #e5e7eb; }
  .footer p { font-size: 12px; color: #9ca3af; }
  .footer .brand { font-weight: 600; color: #6b7280; }
  @media print {
    body { background: #fff; padding: 0; }
    .invoice { box-shadow: none; border-radius: 0; }
  }
</style>
</head>
<body>
<div class="invoice">
  <div class="header">
    <h1>${esc(d.tenantName)}</h1>
    <p class="ref">Facture ${esc(d.reference)} — ${new Date(d.createdAt).toLocaleDateString("fr-FR")}</p>
  </div>
  <div class="info">
    <div><h3>Boutique</h3><p>${esc(d.storeName)}<br>Exercice ${esc(d.anneeSlug)}</p></div>
    <div><h3>Client</h3><p>${esc(d.customerName)}<br>${esc(d.customerPhone)}</p></div>
    <div><h3>Vendeur</h3><p>${esc(d.salerPseudo)} (${esc(d.salerMatricule)})</p></div>
    <div><h3>Devise</h3><p>Tous les montants en ${currencyName}</p></div>
  </div>
  <div class="row head">
    <div>Produit</div><div class="center">Qté</div><div class="right">Prix unitaire</div><div class="center">Réduc.</div><div class="right">Total</div>
  </div>
  ${linesHtml}
  <div class="totals">
    <div class="line"><span>Sous-total</span><span class="val">${money(d.subtotal, d.currency)}</span></div>
    <div class="line"><span>Réduction</span><span class="val">−${money(d.discountAmount, d.currency)}</span></div>
    <div class="line total"><span>Total</span><span class="val">${money(d.totalAmount, d.currency)}</span></div>
  </div>
  <div class="footer"><p>Facture générée par <span class="brand">ELMES-TEKA</span></p></div>
</div>
<script>window.print();</script>
</body>
</html>`;

  const popup = window.open("", "_blank", "width=900,height=700");
  if (!popup) {
    window.alert("Votre navigateur a bloqué la fenêtre de la facture. Autorisez les fenêtres surgissantes pour ce site, puis réessayez.");
    return;
  }
  popup.document.write(html);
  popup.document.close();
}
