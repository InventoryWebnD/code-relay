import type { MetadataRoute } from "next";
import { SITE_URL } from "@/data/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/profile", "/login", "/register", "/dashboard", "/crew", "/gate"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
