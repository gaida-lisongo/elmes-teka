import Bouton from "@/components/site/Bouton";
import { promoPlansLabel } from "@/lib/payments/plans";
import { getPublicPromos } from "@/lib/platform/data";

/** Codes promo publics en cours, sur des étiquettes de carton posées à côté du registre. */
export default async function Promos() {
  const promos = await getPublicPromos().catch((error) => {
    console.error("[PACKS] codes promo illisibles", error);
    return [];
  });
  if (!promos.length) return null;
  return (
    <ul className="cp-promos">
      {promos.map((promo) => (
        <li key={promo.code} className="m-kraft">
          <p>
            <strong>{promo.label}</strong> : -{promo.reduction} % sur {promoPlansLabel(promo.plans) ?? "votre abonnement"} avec le code <b className="cp-code">{promo.code}</b>, jusqu&apos;au{" "}
            {new Date(promo.endsAt).toLocaleDateString("fr-FR", { timeZone: "Africa/Kinshasa" })}
          </p>
          <Bouton compact variante="secondaire" href={`/signup?code=${encodeURIComponent(promo.code)}`}>J&apos;en profite</Bouton>
        </li>
      ))}
    </ul>
  );
}
