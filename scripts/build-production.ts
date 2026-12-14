import { build } from "astro";
import { menu, restaurant } from "../src/lib/content.ts";
import { releaseIssues } from "../src/lib/release.ts";

const issues = releaseIssues(menu, restaurant);
if (issues.length) {
  console.error(`Production release blocked (${issues.length} issues)\n- ${issues.join("\n- ")}`);
  process.exitCode = 1;
} else {
  process.env.TO_TZAKI_RELEASE = "1";
  await build({});
}
