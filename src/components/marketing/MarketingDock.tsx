"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

export default function MarketingDock() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="et-dock-nav">
      <nav className={`et-dock-pill${scrolled ? " et-dock-scrolled" : ""}`}>
        {/* Logo */}
        <Link href="/" className="et-dock-link gap-2 pr-3 pl-2" style={{ color: "#fff" }} aria-label="ELMES-TEKA, accueil">
          <Image
            src="/images/logo/logo-icon.svg"
            alt=""
            width={22}
            height={22}
            priority
            className="flex-shrink-0"
          />
          <span className="font-bold text-sm tracking-tight hidden sm:inline">
            ELMES<span style={{ color: "#3988FF" }}>-TEKA</span>
          </span>
        </Link>

        <div className="et-dock-sep" />

        <Link href="/" className="et-dock-link hidden md:flex">
          Accueil
        </Link>
        <Link href="/#pricing" className="et-dock-link">
          Packs
        </Link>
        <Link href="/guide" className="et-dock-link hidden sm:flex">
          Guide
        </Link>
        <Link href="/evenements" className="et-dock-link">
          Événements
        </Link>
        <Link href="/about" className="et-dock-link hidden md:flex">
          Qui sommes-nous
        </Link>
        <Link href="/contact" className="et-dock-link hidden md:flex">
          Nous contacter
        </Link>

        <div className="et-dock-sep hidden md:block" />

        <Link href="/signin" className="et-dock-link hidden sm:flex">
          Se connecter
        </Link>
        <Link
          href="/signup"
          className="et-dock-cta"
        >
          Commencer
        </Link>
      </nav>
    </div>
  );
}
