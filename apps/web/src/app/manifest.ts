import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Biblefish",
    short_name: "Biblefish",
    description: "Helping people fall in love with exploring the Bible.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0B1D30",
    theme_color: "#0B1D30",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
