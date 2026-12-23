import Bouton from "@/components/site/Bouton";
import { promoPlansLabel } from "@/lib/payments/plans";
import { getPublicPromos } from "@/lib/platform/data";

/** Codes promo publics en cours (ex. offre conférence), affichés sous le hero. */
export default async function PromoBanner() {
  let promos: Awaited<ReturnType<typeof getPublicPromos>> = [];
  try {
    promos = await getPublicPromos();
  } catch (error) {
    console.error("[PROMO BANNER] lecture impossible", error);
  }
  if (!promos.length) return null;

  return (
    <section aria-label="Codes promo en cours" className="st-promo-bande">
      <ul className="st-conteneur">
        {promos.map((promo) => (
          <li key={promo.code}>
            <p>
              <strong>{promo.label}</strong> : {promo.reduction} % de moins sur {promoPlansLabel(promo.plans) ?? "votre abonnement"} avec le code <b>{promo.code}</b>, jusqu&apos;au{" "}
              {new Date(promo.endsAt).toLocaleDateString("fr-FR", { timeZone: "Africa/Kinshasa" })}
            </p>
            <Bouton href={`/signup?code=${encodeURIComponent(promo.code)}`} variante="lien">
              Utiliser ce code
            </Bouton>
          </li>
        ))}
      </ul>
    </section>
  );
}
