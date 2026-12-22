/*
 * Ancienne adresse de confirmation des recharges : même traitement que le callback commun
 * (clé HMAC, statut relu par /check, ordre enregistré côté serveur, crédité une seule fois).
 */
export { POST } from "../callback/route";
