"use client";

import { useEffect, useState } from "react";
import Bouton from "@/components/site/Bouton";

/**
 * Barre « Demander mon invitation » en bas de l'écran, sur téléphone uniquement.
 * Visible une fois la bannière dépassée, masquée dès que le formulaire ou le pied de
 * page est à l'écran pour ne jamais couvrir leurs boutons.
 */
export default function InvitationStickyCta({ seats }: { seats: number }) {
  const [heroVisible, setHeroVisible] = useState(true);
  const [formVisible, setFormVisible] = useState(false);
  const [footerVisible, setFooterVisible] = useState(false);

  useEffect(() => {
    const hero = document.getElementById("event-hero");
    const form = document.getElementById("invitation");
    const footer = document.querySelector("footer");
    if (!hero || !form) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === hero) setHeroVisible(entry.isIntersecting);
        if (entry.target === form) setFormVisible(entry.isIntersecting);
        if (entry.target === footer) setFooterVisible(entry.isIntersecting);
      }
    });
    observer.observe(hero);
    observer.observe(form);
    if (footer) observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  const shown = !heroVisible && !formVisible && !footerVisible;

  return (
    <div aria-hidden={!shown} className="wb-barre">
      <Bouton href="#invitation" tabIndex={shown ? 0 : -1}>Demander mon invitation</Bouton>
      <p className="mt-1.5 text-center">Gratuit, {seats} places, réponse sur WhatsApp</p>
    </div>
  );
}
