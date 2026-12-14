import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdfmake/pdfkit chargent leurs polices par des imports dynamiques (#standard-fonts/*) que le bundle ne sait pas résoudre :
  // on les laisse en dépendances externes et on embarque leurs fichiers dans la fonction serveur du Dossier PDF.
  serverExternalPackages: ["pdfmake", "pdfkit"],
  outputFileTracingIncludes: {
    "/comptabilite/journal": ["./node_modules/.pnpm/pdfkit@*/node_modules/pdfkit/js/**/*"],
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
      use: ["@svgr/webpack"],
    });
    return config;
  },
    
    turbopack: {
      rules: {
        '*.svg': {
          loaders: ['@svgr/webpack'],
          as: '*.js',
        },
      },
    },
  
};

export default nextConfig;
