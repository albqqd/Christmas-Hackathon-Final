import type { MetadataRoute } from "next";

// Lets people add the site to the home screen and open it like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Тайный Санта",
    short_name: "Тайный Санта",
    description: "Анонимный обмен подарками в группе",
    start_url: "/",
    display: "standalone",
    background_color: "#101634",
    theme_color: "#101634",
    lang: "ru",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
