import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_WEB_URL || "https://designkardo.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/house-plans", "/custom-design", "/about", "/contact", "/faq"],
        disallow: [
          "/account",
          "/login",
          "/register",
          "/forgot-password",
          "/reset-password",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
