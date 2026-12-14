import { writeFile } from "node:fs/promises";
import { locales } from "../src/lib/schema.ts";
import { routes } from "../src/lib/format.ts";

export function securityHeaders(draft: boolean): Record<string, string> {
  return {
    "Content-Security-Policy": "frame-ancestors 'none'",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    ...(draft ? { "X-Robots-Tag": "noindex, nofollow" } : {}),
  };
}

export async function writeOutputMetadata(dir: URL, origin: string | null) {
  const draft = origin === null;
  const headerRules = [
    "/*",
    ...Object.entries(securityHeaders(draft)).map(([key, value]) => `  ${key}: ${value}`),
    ...["/", "/en/", "/index.html", "/en/index.html", "/robots.txt", "/sitemap.xml"]
      .map((path) => `${path}\n  Cache-Control: ${draft ? "no-store" : "no-cache, must-revalidate"}`),
    "/_astro/*\n  Cache-Control: public, max-age=31536000, immutable",
  ];
  const robots = draft ? "User-agent: *\nDisallow: /\n"
    : `User-agent: *\nAllow: /\nSitemap: ${new URL("/sitemap.xml", origin)}\n`;
  await writeFile(new URL("_headers", dir), headerRules.join("\n") + "\n");
  await writeFile(new URL("robots.txt", dir), robots);
  if (origin) {
    const link = (locale: typeof locales[number]) => new URL(routes[locale], origin).href;
    const alternates = locales.map((locale) => `<xhtml:link rel="alternate" hreflang="${locale}" href="${link(locale)}"/>`).join("");
    const urls = locales.map((locale) => `<url><loc>${link(locale)}</loc>${alternates}<xhtml:link rel="alternate" hreflang="x-default" href="${link("el")}"/></url>`).join("\n");
    await writeFile(new URL("sitemap.xml", dir),
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`);
  }
}
