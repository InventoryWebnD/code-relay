import type { MetadataRoute } from "next";
import { SITE_URL } from "@/data/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    // private pages carry a noindex tag, which search engines can only see if they may open them
    rules: { userAgent: "*", allow: "/", disallow: ["/api/"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
