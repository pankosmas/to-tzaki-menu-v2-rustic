import { mkdir, writeFile } from "node:fs/promises";
import { menu } from "../src/lib/content.ts";

const columns = [
  "category_id", "item_id", "selling_id", "source_photo", "original_greek",
  "proposed_greek", "proposed_english", "draft_price_eur", "draft_unit",
  "draft_size", "draft_volume_ml", "draft_weight_g", "photo_allergen_codes_unverified",
  "photo_frozen_mark_unverified", "printed_item_marks_unverified", "notes", "allergen_status",
  "approved_price_eur", "approved_unit", "approved_volume_ml", "approved_weight_g", "confirmed_allergens",
  "ingredient_review_status", "verified_dietary_labels", "verified_frozen_status",
  "approved_origin_el", "approved_origin_en", "availability",
  "approval_status", "approval_date", "required_owner_action",
];
const rows: (string | number | null)[][] = [columns];

for (const category of menu.categories) {
  for (const item of category.items) {
    for (const offer of item.pricing.offers) {
      rows.push([
        category.id, item.id, offer.id, item.source.photo,
        offer.source.legacyGreek, item.name.el, item.name.en, offer.priceCents === null ? null : (offer.priceCents / 100).toFixed(2),
        offer.unit, offer.size, offer.volumeMl, offer.weightG, offer.source.printedAllergens,
        item.source.printedMarks.includes("frozen") ? "yes" : null, item.source.printedMarks.join(","),
        offer.source.notes.join(" "), offer.allergens.status,
        offer.approval && offer.priceCents !== null ? (offer.priceCents / 100).toFixed(2) : null,
        offer.approval ? offer.unit : null, offer.approval ? offer.volumeMl : null, offer.approval ? offer.weightG : null,
        offer.allergens.status === "verified" ? offer.allergens.ids.join(",") : offer.allergens.status === "verified-none" ? "verified none" : null,
        item.approval && item.ingredients ? "reviewed" : "pending",
        item.approval ? item.dietary.join(",") : null,
        item.approval && item.frozen !== null ? (item.frozen ? "frozen" : "not frozen") : null,
        item.approval ? item.origin?.el ?? null : null, item.approval ? item.origin?.en ?? null : null, item.availability,
        item.approval && offer.approval ? "approved" : "pending", offer.approval?.date ?? null,
        "Confirm current names, ingredients, price including tax, unit/size, allergens, origin/producer, product status and availability.",
      ]);
    }
  }
}

function cell(value: string | number | null) {
  const text = String(value ?? "");
  const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

const csv = "\ufeff" + rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
await mkdir(new URL("../docs/", import.meta.url), { recursive: true });
await writeFile(new URL("../docs/menu-owner-review.csv", import.meta.url), csv);
console.log(`Wrote ${rows.length - 1} review rows to docs/menu-owner-review.csv.`);
