// The web app manifest: lets the phone layout be installed to the home screen as an app.
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Synthetic Shark Tank",
    short_name: "Shark Tank",
    description: "Product ideas that move away from the average: a playful what-if, ideas grouped by industry, 3D prototypes and a panel of Sharks.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#faf5ea",
    theme_color: "#faf5ea",
    categories: ["education", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
