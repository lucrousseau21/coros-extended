import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "COROS Extended — Sommeil, Récupération & Effort",
    short_name: "COROS Ext",
    description:
      "Tableau de bord biométrique avancé pour montres COROS (Sommeil, Récupération, Effort, VFC, Charge & Entraînement) propulsé par le MCP officiel COROS.",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#080A0E",
    theme_color: "#080A0E",
    categories: ["fitness", "health", "sports"],
    lang: "fr",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Aujourd'hui",
        short_name: "Aujourd'hui",
        url: "/?tab=today",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Biologie & Sommeil",
        short_name: "Biologie",
        url: "/?tab=biology",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Effort & Séances",
        short_name: "Effort",
        url: "/?tab=strain",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Entraînement & GPX",
        short_name: "Plans",
        url: "/?tab=training",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
