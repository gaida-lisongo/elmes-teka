"use client";

import { useEffect, useState } from "react";
import { ArrowRightIcon } from "@/icons";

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
    <div
      aria-hidden={!shown}
      className={`fixed inset-x-0 bottom-0 z-40 border-t bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_rgba(16,43,80,0.12)] transition-transform duration-300 lg:hidden ${
        shown ? "translate-y-0" : "pointer-events-none translate-y-full"
      }`}
      style={{ borderColor: "#E2E8F0" }}
    >
      <a
        href="#invitation"
        tabIndex={shown ? 0 : -1}
        className="flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-base font-semibold text-white"
        style={{ background: "#22C55E" }}
      >
        Demander mon invitation
        <ArrowRightIcon className="h-4 w-4" />
      </a>
      <p className="mt-1.5 text-center text-xs" style={{ color: "#64748B" }}>
        Gratuit · {seats} places · réponse sur WhatsApp
      </p>
    </div>
  );
}
