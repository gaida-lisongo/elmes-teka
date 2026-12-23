"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Bouton from "@/components/site/Bouton";
import { promoPlansLabel, type Plan } from "@/lib/payments/plans";
import sol from "@/components/site/sol.module.css";

type Promo = { code: string; label: string; reduction: number; endsAt: string; remaining: number | null; plans?: Plan[] };

function remainingParts(endsAt: string, now: number) {
  const diff = Math.max(0, new Date(endsAt).getTime() - now);
  return {
    done: diff === 0,
    parts: [
      { label: "Jours", value: Math.floor(diff / 86_400_000) },
      { label: "Heures", value: Math.floor(diff / 3_600_000) % 24 },
      { label: "Min", value: Math.floor(diff / 60_000) % 60 },
      { label: "Sec", value: Math.floor(diff / 1000) % 60 },
    ],
  };
}

export default function PromoSpotlightCard({ promo }: { promo: Promo }) {
  // Pas d'heure côté serveur : le compte à rebours démarre après hydratation.
  const [now, setNow] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  const pathname = usePathname();
  const countdown = now === null ? null : remainingParts(promo.endsAt, now);
  if (countdown?.done) return null;
  /* Page d'une conférence : la seule action attendue est la demande d'invitation,
     et le code de l'édition se donne en salle. */
  if (/^\/evenements\/[^/]+/.test(pathname ?? "")) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(promo.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section aria-label="Promotion en cours" className={sol.sol}>
      {/* La carte est posée sur le sol de l'avenue, qui se prolonge dans le pied de page */}
      <div className="st-conteneur st-promo">
        <div className="st-promo-billet">
          <p className="st-promo-nom">{promo.label}</p>
          <h2>{promo.reduction} % de moins sur {promoPlansLabel(promo.plans) ?? "votre abonnement"} ELMES-TEKA</h2>
          <dl className="st-promo-temps" aria-live="off">
            {["Jours", "Heures", "Min", "Sec"].map((nom, i) => (
              <div key={nom}>
                <dt>{nom}</dt>
                <dd>{countdown ? String(countdown.parts[i].value).padStart(2, "0") : "--"}</dd>
              </div>
            ))}
          </dl>
          {promo.remaining !== null && (
            <p className="st-promo-reste">
              Il reste {promo.remaining} place{promo.remaining > 1 ? "s" : ""} à ce tarif.
            </p>
          )}
        </div>
        <div className="st-promo-talon">
          <p>Votre code</p>
          <button type="button" onClick={copy} aria-label={`Copier le code ${promo.code}`}>
            <strong>{promo.code}</strong>
            <span>{copied ? "Copié" : "Copier"}</span>
          </button>
          <Bouton href={`/signup?code=${encodeURIComponent(promo.code)}`}>Utiliser ce code</Bouton>
        </div>
      </div>
    </section>
  );
}
