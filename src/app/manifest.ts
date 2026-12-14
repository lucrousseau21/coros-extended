import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "COROS Extended — Sleep, Recovery & Strain",
    short_name: "COROS Ext",
    description:
      "Advanced biometric dashboard for COROS watches (Sleep, Recovery, Strain, HRV, Load & Training) powered by the official COROS MCP.",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#080A0E",
    theme_color: "#080A0E",
    categories: ["fitness", "health", "sports"],
    lang: "en",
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
        name: "Today",
        short_name: "Today",
        url: "/?tab=today",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Biology & Sleep",
        short_name: "Biology",
        url: "/?tab=biology",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Strain & Workouts",
        short_name: "Strain",
        url: "/?tab=strain",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Training & GPX",
        short_name: "Plans",
        url: "/?tab=training",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
