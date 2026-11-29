import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "EMMS – E Manav Mangal School",
    short_name: "EMMS",
    description: "Class 6 teaching assistant for Manav Mangal School",
    start_url: "/",
    display: "standalone",
    background_color: "#fffaf3",
    theme_color: "#f97316",
    orientation: "portrait-primary",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
