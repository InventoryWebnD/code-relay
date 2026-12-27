import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION } from "@/data/seo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Code Relay 5.0",
    short_name: "Code Relay",
    description: SITE_DESCRIPTION,
    lang: "en-IN",
    // finalists land straight on their pass; everyone else gets the sign-in page
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#1a0b10",
    theme_color: "#12070a",
    categories: ["education", "events"],
    shortcuts: [
      { name: "Scan a gate", url: "/dashboard#scan", icons: [{ src: "/brand/app-192.png", sizes: "192x192" }] },
      { name: "Campus map", url: "/dashboard#map", icons: [{ src: "/brand/app-192.png", sizes: "192x192" }] },
      { name: "Event website", url: "/", icons: [{ src: "/brand/app-192.png", sizes: "192x192" }] },
    ],
    icons: [
      { src: "/brand/app-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/app-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/app-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    screenshots: [
      { src: "/brand/dash-pass.webp", sizes: "600x1231", type: "image/webp", form_factor: "narrow", label: "Your live pass" },
      { src: "/brand/dash-map.webp", sizes: "600x1231", type: "image/webp", form_factor: "narrow", label: "Walking directions on campus" },
      { src: "/brand/dash-schedule.webp", sizes: "600x1231", type: "image/webp", form_factor: "narrow", label: "The itinerary" },
      { src: "/brand/dash-wide.webp", sizes: "1366x768", type: "image/webp", form_factor: "wide", label: "The dashboard on a laptop" },
    ],
  };
}
