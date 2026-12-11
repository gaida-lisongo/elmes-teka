"use client";

import Script from "next/script";

/*
 * Pixel Meta (navigateur). Chargé seulement si NEXT_PUBLIC_META_PIXEL_ID est défini.
 * Les conversions sont doublées côté serveur (Conversions API) avec le même event_id.
 */

type Fbq = (command: string, name: string, params?: Record<string, unknown>, options?: { eventID?: string }) => void;

export function trackPixel(name: string, params?: Record<string, unknown>, eventId?: string) {
  const fbq = (window as unknown as { fbq?: Fbq }).fbq;
  if (fbq) fbq("track", name, params, eventId ? { eventID: eventId } : undefined);
}

export default function MetaPixel() {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  if (!pixelId || !/^\d{5,20}$/.test(pixelId)) return null;

  return (
    <Script id="meta-pixel" strategy="afterInteractive">
      {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixelId}');fbq('track','PageView');`}
    </Script>
  );
}
