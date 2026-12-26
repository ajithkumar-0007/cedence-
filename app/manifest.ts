import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cadence — Train with intent. Eat with clarity.",
    short_name: "Cadence",
    description:
      "A personal fitness companion: guided exercises, photo meal analysis, calorie and macro targets, progress and healthy routines.",
    id: "/",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f3f0e7",
    theme_color: "#173023",
    categories: ["health", "fitness", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Log a meal", short_name: "Log meal", url: "/meals/new", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Train", short_name: "Train", url: "/exercises", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Today", short_name: "Today", url: "/dashboard", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
