import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "https://cosmosc.vercel.app";
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/search", "/legal/"],
        disallow: ["/api/", "/admin/", "/dashboard", "/settings/", "/compose", "/pay/"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
