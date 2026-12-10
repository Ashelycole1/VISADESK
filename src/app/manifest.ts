import type { MetadataRoute } from "next";

/** Installable app (TECHNICAL-DESIGN section 13): crest on navy. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cavendish Visa Desk",
    short_name: "Visa Desk",
    description: "Student pass renewals for international students at Cavendish University Uganda.",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    theme_color: "#213769",
    background_color: "#213769",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
