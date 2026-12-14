import assert from "node:assert/strict";
import { test } from "node:test";
import { allergens, menu, restaurant } from "../src/lib/content.ts";
import { formatPrice } from "../src/lib/format.ts";
import { permanentOrigin, releaseIssues } from "../src/lib/release.ts";
import { menuSchema, restaurantSchema } from "../src/lib/schema.ts";
import { normalizeSearch } from "../src/lib/search.ts";

test("the canonical bilingual menu retains all categories, items and offers", () => {
  const items = menu.categories.flatMap(({ items }) => items);
  assert.deepEqual(menu.categories.map(({ id }) => id), Array.from({ length: 14 }, (_, i) => `c${i + 1}`));
  assert.equal(items.length, 88);
  assert.equal(items.flatMap(({ pricing }) => pricing.offers).length, 96);
  assert.equal(allergens.length, 14);
});

test("validation rejects a missing locale, duplicate ID and unsupported allergen", () => {
  const invalidCases = [
    (data: typeof menu) => { data.categories[0].name.en = " "; },
    (data: typeof menu) => { data.categories[1].id = data.categories[0].id; },
    (data: typeof menu) => { data.categories[0].items[0].pricing.offers[0].allergens = { status: "verified", ids: [15] }; },
  ];
  for (const invalidate of invalidCases) {
    const data = structuredClone(menu);
    invalidate(data);
    assert.equal(menuSchema.safeParse(data).success, false);
  }
});

test("prices use locale conventions and search accepts Greek accents and case", () => {
  assert.equal(formatPrice(650, "el").replace(/\s/g, " "), "6,50 €");
  assert.equal(formatPrice(650, "en"), "€6.50");
  assert.equal(normalizeSearch("ΓΊΓΑΝΤΕΣ"), normalizeSearch("γιγαντες"));
});

test("release requires explicit approvals, an approved domain, prices and allergens", () => {
  const issues = releaseIssues(menu, restaurant);
  for (const blocker of ["dated owner release approval", "permanent HTTPS domain", "c8-1: final price",
    "c9-1: final price", "c7-2: allergen verification", "c11-1: confirm beverage serving volume"]) {
    assert.ok(issues.some((issue) => issue.includes(blocker)), blocker);
  }
  assert.equal(permanentOrigin("https://restaurant.netlify.app"), null);
});

test("a complete fixture is accepted and unresolved critical fields fail independently", () => {
  const approval = { date: "2020-01-01", reference: "Fixture approval" };
  const labels = { el: "Δοκιμή", en: "Fixture" };
  const category = structuredClone(menu.categories[0]);
  category.items = category.items.slice(0, 1);
  category.approval = approval;
  const item = category.items[0];
  item.approval = approval;
  item.availability = "available";
  item.ingredients = [labels];
  item.frozen = false;
  const offer = item.pricing.offers[0];
  offer.unit = "portion";
  offer.approval = approval;
  offer.allergens = { status: "verified-none", ids: [] };
  const approved = structuredClone(restaurant);
  approved.address = labels;
  approved.contact.phone = "+12025550123";
  approved.contact.directions = "https://example.org/directions";
  approved.notices = Object.fromEntries(Object.keys(approved.notices).map((key) => [key, labels])) as typeof approved.notices;
  approved.release = { ...approved.release, approval, brandingApproval: approval, legalApproval: approval,
    contactApproval: approval, domainApproval: approval, canonicalOrigin: "https://menu.restaurant-demoed.gr" };
  const fixture = menuSchema.parse({ ...menu, categories: [category] });
  assert.deepEqual(releaseIssues(fixture, restaurantSchema.parse(approved)), []);
  offer.allergens = { status: "unknown", ids: [] };
  assert.ok(releaseIssues({ ...menu, categories: [category] }, approved).some((issue) => issue.includes("allergen verification")));
});
