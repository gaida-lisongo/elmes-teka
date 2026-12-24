"use client";

import { useEffect, useRef } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";

/*
 * Pixel Meta (navigateur). Chargé seulement si NEXT_PUBLIC_META_PIXEL_ID est défini.
 * - PageView à chaque changement de page (navigation Next.js comprise), uniquement sur les
 *   parcours marketing : site public, inscription, onboarding et achat d'un pack.
 *   L'espace de gestion (ventes, stocks, clients…) n'est jamais suivi.
 * - Arrivée depuis une publicité (utm_*, fbclid) : mémorisée 90 jours dans le cookie et_attr,
 *   lu par le serveur à l'inscription et au paiement (rapprochement publicité → achat).
 * - Les conversions sont doublées côté serveur (Conversions API) avec le même event_id.
 */

type Fbq = (command: string, name: string, params?: Record<string, unknown>, options?: { eventID?: string }) => void;

const TRACKED_PREFIXES = ["/about", "/contact", "/evenements", "/guide", "/packs", "/signup", "/signin", "/onboarding", "/annees"];
const ATTRIBUTION_COOKIE = "et_attr";
const ATTRIBUTION_DAYS = 90;

export function isTrackedPath(pathname: string): boolean {
  return pathname === "/" || TRACKED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function trackPixel(name: string, params?: Record<string, unknown>, eventId?: string) {
  const fbq = (window as unknown as { fbq?: Fbq }).fbq;
  if (fbq) fbq("track", name, params, eventId ? { eventID: eventId } : undefined);
}

/** Événement personnalisé (ex. InviteQualified) : fbq("trackCustom"), même dédoublonnage par eventID. */
export function trackPixelCustom(name: string, params?: Record<string, unknown>, eventId?: string) {
  const fbq = (window as unknown as { fbq?: Fbq }).fbq;
  if (fbq) fbq("trackCustom", name, params, eventId ? { eventID: eventId } : undefined);
}

function rememberAttribution() {
  const params = new URLSearchParams(window.location.search);
  const fbclid = params.get("fbclid");
  const source = params.get("utm_source");
  if (!fbclid && !source) return;
  const value = {
    s: source ?? undefined,
    m: params.get("utm_medium") ?? undefined,
    c: params.get("utm_campaign") ?? undefined,
    t: params.get("utm_content") ?? undefined,
    f: fbclid ?? undefined,
    u: `${window.location.origin}${window.location.pathname}`,
    ts: Date.now(),
  };
  const encoded = encodeURIComponent(JSON.stringify(value)).slice(0, 1500);
  document.cookie = `${ATTRIBUTION_COOKIE}=${encoded}; Max-Age=${ATTRIBUTION_DAYS * 86400}; Path=/; SameSite=Lax; Secure`;
}

export default function MetaPixel() {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const enabled = Boolean(pixelId && /^\d{5,20}$/.test(pixelId));
  const pathname = usePathname();
  const tracked = isTrackedPath(pathname ?? "");
  // La première page est comptée par le script de chargement ; l'effet compte les navigations suivantes.
  const firstRender = useRef(true);

  useEffect(() => {
    const isFirst = firstRender.current;
    firstRender.current = false;
    if (!enabled || !tracked) return;
    rememberAttribution();
    if (!isFirst) trackPixel("PageView");
  }, [enabled, tracked, pathname]);

  if (!enabled) return null;

  // autoConfig désactivé : le pixel ne lit pas les boutons ni le contenu des pages de gestion.
  return (
    <Script id="meta-pixel" strategy="afterInteractive">
      {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('set','autoConfig',false,'${pixelId}');fbq('init','${pixelId}');${tracked ? "fbq('track','PageView');" : ""}`}
    </Script>
  );
}
