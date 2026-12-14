import { defineConfig } from "astro/config";
import { menu, restaurant } from "./src/lib/content.ts";
import { releaseIssues } from "./src/lib/release.ts";
import { securityHeaders, writeOutputMetadata } from "./scripts/output-metadata.ts";
import { inspectOutput } from "./scripts/check-output.ts";

const production = process.env.TO_TZAKI_RELEASE === "1";
const origin = production ? restaurant.release.canonicalOrigin : null;

if (production) {
  const issues = releaseIssues(menu, restaurant);
  if (issues.length) throw new Error(`Production release blocked (${issues.length}):\n- ${issues.join("\n- ")}`);
}

export default defineConfig({
  output: "static",
  trailingSlash: "always",
  site: origin ?? undefined,
  devToolbar: { enabled: false },
  markdown: { syntaxHighlight: false },
  build: { inlineStylesheets: "never" },
  security: {
    csp: {
      directives: [
        "default-src 'none'", "img-src 'self'", "font-src 'self'", "base-uri 'none'",
        "object-src 'none'", "form-action 'none'", "connect-src 'self'",
      ],
    },
  },
  vite: {
    define: { __TO_TZAKI_RELEASE__: JSON.stringify(production) },
    server: { headers: securityHeaders(!production) },
    preview: { headers: securityHeaders(!production) },
  },
  integrations: [{
    name: "menu-output",
    hooks: {
      "astro:build:done": async ({ dir }) => {
        await writeOutputMetadata(dir, origin);
        await inspectOutput(dir, origin);
      },
    },
  }],
});
