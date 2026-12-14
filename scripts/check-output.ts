import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { relative, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { menu, restaurant } from "../src/lib/content.ts";
import { interfaceText } from "../src/i18n/text.ts";
import { routes } from "../src/lib/format.ts";
import { locales } from "../src/lib/schema.ts";

const privateMarkers = /reference\/|legacyGreek|printedAllergens|printedMarks|printedNotices|brandingApproval|menu-review\.csv|menu\.json/;

export async function inspectOutput(dir: URL, origin: string | null) {
  const root = new Set(["index.html", "en/index.html", "_headers", "robots.txt", "favicon.svg",
    ...(origin ? ["sitemap.xml"] : [])]);
  const images = menu.categories.flatMap(({ items }) => items
    .filter((item) => item.approval && (!origin || item.availability !== "excluded") && item.image)
    .map((item) => item.image!.src.slice(1)));
  const files = await readdir(dir, { recursive: true, withFileTypes: true });
  for (const entry of files) {
    if (entry.isDirectory()) continue;
    const path = relative(fileURLToPath(dir), join(entry.parentPath, entry.name)).replaceAll("\\", "/");
    const builtAsset = /^_astro\/[\w.-]+\.[\w-]{8}\.(?:css|js)$/.test(path);
    assert.ok(entry.isFile() && (root.has(path) || images.includes(path) || builtAsset),
      `Unexpected public asset: ${path}`);
    if (builtAsset) {
      const source = await readFile(new URL(path, dir), "utf8");
      assert.ok(!privateMarkers.test(source), `Private menu metadata found in ${path}`);
    }
  }
  for (const file of [...root, ...images]) await readFile(new URL(file, dir));
  for (const locale of locales) {
    const html = await readFile(new URL(routes[locale].slice(1) + "index.html", dir), "utf8");
    assert.ok(html.includes(`<html lang="${locale}">`), `Missing ${locale} language`);
    assert.ok(html.includes('http-equiv="content-security-policy"'), "Missing HTML Content Security Policy");
    assert.ok(!privateMarkers.test(html), "Private menu metadata found in HTML");
    assert.equal(html.includes('name="robots" content="noindex, nofollow"'), !origin, "Wrong page indexing mode");
    assert.equal(html.includes('id="preview-notice"'), !origin, "Wrong preview notice mode");
    for (const language of locales) {
      assert.equal(html.includes(interfaceText[language].previewWarning), !origin, `Wrong ${language} preview warning mode`);
    }
    for (const alternate of locales) {
      const path = origin ? new URL(routes[alternate], origin).href : routes[alternate];
      assert.ok(html.includes(`rel="alternate" hreflang="${alternate}" href="${path}"`), `Missing ${alternate} language alternate`);
    }
    if (origin) {
      assert.ok(html.includes(`rel="canonical" href="${new URL(routes[locale], origin)}"`));
      assert.ok(html.includes('type="application/ld+json"'));
      assert.ok(!html.includes('class="printed-notices"'),
        "Unapproved printed annotations found in the release build");
    }
  }
  const headers = await readFile(new URL("_headers", dir), "utf8");
  assert.equal(headers.includes("X-Robots-Tag: noindex, nofollow"), !origin);
  const robots = await readFile(new URL("robots.txt", dir), "utf8");
  assert.equal(robots.includes("Disallow: /"), !origin);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const origin = process.argv.includes("--production") ? restaurant.release.canonicalOrigin : null;
  if (process.argv.includes("--production") && !origin) throw new Error("No canonical origin is configured");
  await inspectOutput(new URL("../dist/", import.meta.url), origin);
  console.log("Public output passed privacy, indexing, asset and metadata checks.");
}
