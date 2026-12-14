import type { Menu, Restaurant } from "./schema.ts";

export function permanentOrigin(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname;
    const validName = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/i.test(host);
    const ignoredHost = /(?:^|\.)(?:example\.(?:com|net|org)|netlify\.app|vercel\.app|pages\.dev|workers\.dev|github\.io|github\.com|onrender\.com|web\.app|firebaseapp\.com|surge\.sh|neocities\.org|trycloudflare\.com|ngrok(?:-free)?\.(?:app|dev)|localhost|local|test|invalid|example)$/i;
    const previewLabel = /(?:^|[.-])(?:preview|pr-\d+|staging|stage|sandbox|demo|dev|test)(?:[.-]|$)/i;
    if (url.protocol === "https:" && validName && !ignoredHost.test(host) && !previewLabel.test(host)
        && !url.port && !url.username && !url.password && (value === url.origin || value === url.origin + "/")) {
      return url.origin;
    }
  } catch {
    // Invalid inputs have no approved origin.
  }
  return null;
}

const placeholder = /(?:\b(?:placeholder|example\.com|tbd|todo|draft)\b|προσχέδιο|εκκρεμεί)/iu;

export function releaseIssues(menu: Menu, restaurant: Restaurant) {
  const issues: string[] = [];
  const { release, contact } = restaurant;
  const require = (condition: unknown, detail: string) => {
    if (!condition) issues.push(detail);
  };
  const clean = (value: string) => !placeholder.test(value);
  const approved = (value: Restaurant["release"]["approval"]) =>
    value && clean(value.reference) && value.date <= new Date().toISOString().slice(0, 10);
  const complete = (value: { el: string; en: string } | null) =>
    value && clean(value.el) && clean(value.en);
  require(approved(release.approval), "Restaurant: dated owner release approval required");
  require(approved(release.brandingApproval), "Restaurant: branding approval required");
  require(approved(release.legalApproval), "Restaurant: legal information and food disclosure approval required");
  require(approved(release.contactApproval), "Restaurant: public business and contact details approval required");
  require(release.canonicalOrigin && permanentOrigin(release.canonicalOrigin) && approved(release.domainApproval),
    "Restaurant: confirm the permanent HTTPS domain and record domain approval");
  require(complete(restaurant.address), "Restaurant: verified bilingual address required");
  require(complete(restaurant.name) && complete(restaurant.location) && complete(restaurant.region), "Restaurant: verified name and location required");
  require(contact.phone && !/(?:0{6,}|123456789|987654321)/.test(contact.phone), "Restaurant: verified phone required");
  require(contact.directions && clean(contact.directions), "Restaurant: verified directions URL required");
  require(!contact.facebook || clean(contact.facebook), "Restaurant: replace the Facebook placeholder");
  require(!contact.hours || complete(contact.hours), "Restaurant: replace the opening hours placeholder");
  for (const [key, value] of Object.entries(restaurant.notices)) {
    require(complete(value), `Restaurant: approve and supply bilingual ${key} notice`);
  }

  let visibleItems = 0;
  for (const category of menu.categories) {
    const visible = category.items.filter((item) => item.availability !== "excluded");
    if (visible.length) require(approved(category.approval) && complete(category.name),
      `${category.id}: category names require approval`);
    for (const item of category.items) {
      require(approved(item.approval), `${item.id}: approve the item or its explicit exclusion`);
      if (item.availability === "excluded") continue;
      visibleItems++;
      require(item.availability !== "pending", `${item.id}: availability unresolved`);
      require(complete(item.name) && (!item.description || complete(item.description)), `${item.id}: resolve draft names or descriptions`);
      require(item.ingredients && item.ingredients.every(complete), `${item.id}: review ingredient disclosures`);
      require(!item.origin || complete(item.origin), `${item.id}: resolve the origin/producer disclosure`);
      require(item.frozen !== null, `${item.id}: confirm frozen-product status`);
      require(!item.image || complete(item.image.alt), `${item.id}: resolve image text`);
      const presentations = new Set<string>();
      for (const offer of item.pricing.offers) {
        require(approved(offer.approval), `${offer.id}: approve price, unit, quantity and allergens`);
        require(offer.unit, `${offer.id}: selling unit required`);
        require(offer.priceCents !== null, `${offer.id}: final price required`);
        require(offer.allergens.status === "verified" || offer.allergens.status === "verified-none",
          `${offer.id}: allergen verification required`);
        require(!category.requiresMeasure || offer.unit === "kg" || offer.unit === "litre" || offer.volumeMl || offer.weightG,
          `${offer.id}: confirm beverage serving volume or net weight`);
        require(!offer.portion || complete(offer.portion), `${offer.id}: resolve the draft portion label`);
        const presentation = JSON.stringify([offer.unit, offer.size, offer.volumeMl, offer.weightG, offer.portion]);
        require(!presentations.has(presentation), `${offer.id}: give each offer a distinct serving label`);
        presentations.add(presentation);
      }
    }
  }
  require(visibleItems > 0, "Menu: approve at least one visible item");
  return issues;
}
