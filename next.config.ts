import type { NextConfig } from "next";

/*
 * SVGR : garder le viewBox des icônes de /icons. Par défaut SVGO le retire, et une icône
 * redimensionnée par une classe (h-4 w-4, [&_svg]:h-5…) est alors rognée et collée en
 * haut à gauche au lieu d'être mise à l'échelle : d'où les icônes « décalées ».
 */
const svgrLoader = {
  loader: "@svgr/webpack",
  options: {
    svgoConfig: {
      plugins: [{ name: "preset-default", params: { overrides: { removeViewBox: false } } }],
    },
  },
};

const nextConfig: NextConfig = {
  // pdfmake/pdfkit chargent leurs polices par des imports dynamiques (#standard-fonts/*) que le bundle ne sait pas résoudre :
  // on les laisse en dépendances externes et on embarque leurs fichiers dans la fonction serveur du Dossier PDF.
  serverExternalPackages: ["pdfmake", "pdfkit"],
  outputFileTracingIncludes: {
    "/comptabilite/journal": ["./node_modules/.pnpm/pdfkit@*/node_modules/pdfkit/js/**/*"],
    // Playbooks du Conseiller : lus au démarrage par fs, donc à embarquer dans la fonction serveur.
    "/advisor": ["./src/lib/advisor/playbooks/*.md"],
  },
  experimental: { useTypeScriptCli: false, workerThreads: true, cpus: 2, agentUpgrade: "security" },
  // Le cluster Pusher n'est pas un secret : on réutilise PUSHER_CLUSTER côté navigateur.
  env: {
    NEXT_PUBLIC_PUSHER_CLUSTER: process.env.NEXT_PUBLIC_PUSHER_CLUSTER ?? process.env.PUSHER_CLUSTER ?? "",
  },
  async redirects() {
    return [
      { source: "/plateforme", destination: "/platform", permanent: false },
      { source: "/plateforme/:path*", destination: "/platform/:path*", permanent: false },
      { source: "/admin", destination: "/platform", permanent: false },
    ];
  },
  // Assets de /public : noms non versionnés, donc cache d'un jour + revalidation en arrière-plan d'une semaine
  // (un fichier remplacé est servi à jour au plus tard le lendemain). Les fichiers /_next/static sont déjà immuables.
  async headers() {
    const publicAssetCache = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }];
    return [
      { source: "/images/:path+", headers: publicAssetCache },
      { source: "/guide/shots/:path+", headers: publicAssetCache },
      { source: "/guide/videos/:path+", headers: publicAssetCache },
      { source: "/videos/:path+", headers: publicAssetCache },
      { source: "/:file(favicon.ico|favicon.svg|apple-touch-icon.png|icon-192.png|icon-512.png|site.webmanifest)", headers: publicAssetCache },
    ];
  },
  images: {
    // AVIF puis WebP selon le navigateur ; les images optimisées restent 7 jours en cache.
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 604800,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.pexels.com",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/,
      use: [svgrLoader],
    });
    return config;
  },
    
    turbopack: {
      rules: {
        '*.svg': {
          loaders: [svgrLoader],
          as: '*.js',
        },
      },
    },
  
};

export default nextConfig;
