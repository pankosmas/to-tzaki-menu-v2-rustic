import { z } from "zod";

export const locales = ["el", "en"] as const;
export type Locale = (typeof locales)[number];

const text = z.string().trim().min(1);
const id = text.regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/);
const measure = z.number().int().positive().nullable();
const localized = z.strictObject({ el: text, en: text });
const date = z.iso.date();
const approval = z.strictObject({ date, reference: text }).nullable();

export const unitNames = ["portion", "kg", "glass", "bottle", "piece", "carafe", "cup", "can", "litre"] as const;
export const iconNames = ["sprig", "leaf", "wedge", "pot", "flame", "pan", "fish", "pie", "sweet", "glass", "beer", "wine", "carafe", "coffee"] as const;
export const dietaryNames = ["vegetarian", "vegan", "homemade", "local", "servedHot"] as const;
export const menuMarkNames = ["homemade", "local", "servedHot", "vegetarian", "vegan", "frozen"] as const satisfies readonly ((typeof dietaryNames)[number] | "frozen")[];
export type MenuMarkName = (typeof menuMarkNames)[number];
const allergyId = z.number().int().min(1).max(14);
const noAllergenIds = z.tuple([]);
const allergy = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("unknown"), ids: noAllergenIds }),
  z.strictObject({ status: z.literal("pending"), ids: noAllergenIds }),
  z.strictObject({ status: z.literal("verified"), ids: z.array(allergyId).min(1) }),
  z.strictObject({ status: z.literal("verified-none"), ids: noAllergenIds }),
]).superRefine(({ ids }, context) => {
  if (new Set(ids).size !== ids.length) {
    context.addIssue({ code: "custom", path: ["ids"], message: "Duplicate allergen IDs" });
  }
});
const offer = z.strictObject({
  id, order: z.number().int().positive(),
  unit: z.enum(unitNames).nullable(),
  size: z.enum(["small", "large"]).nullable(),
  volumeMl: measure, weightG: measure, portion: localized.nullable(),
  allergens: allergy, approval,
  source: z.strictObject({ legacyGreek: text, printedAllergens: text.nullable(), notes: z.array(text) }),
});
const price = z.number().int().nonnegative().max(99999999);
const priced = offer.extend({ priceCents: price });
const pending = offer.extend({ priceCents: z.null() });
const variable = offer.extend({ priceCents: price.nullable() });
const pricing = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("fixed"), offers: z.tuple([priced]) }),
  z.strictObject({ kind: z.literal("by-weight"), offers: z.tuple([priced.extend({ unit: z.literal("kg") })]) }),
  z.strictObject({ kind: z.literal("pending"), display: z.literal("ask-staff").optional(), offers: z.tuple([pending]) }),
  z.strictObject({ kind: z.literal("variants"), offers: z.tuple([variable, variable]).rest(variable) }),
]);

const item = z.strictObject({
  id, categoryId: id, order: z.number().int().positive(),
  name: localized, description: localized.nullable(),
  unitInName: z.literal("bottle").optional(),
  ingredients: z.array(localized).nullable(),
  dietary: z.array(z.enum(dietaryNames)),
  origin: localized.nullable(),
  frozen: z.boolean().nullable(),
  availability: z.enum(["pending", "available", "unavailable", "excluded"]),
  image: z.strictObject({
    src: z.string().regex(/^\/menu-assets\/[a-z0-9-]+\.(?:webp|avif|jpe?g|png)$/),
    alt: localized, width: z.number().int().positive(), height: z.number().int().positive(),
  }).nullable(),
  source: z.strictObject({ photo: text, printedMarks: z.array(z.enum(menuMarkNames)) }),
  approval, pricing,
});

const category = z.strictObject({
  id, order: z.number().int().positive(), icon: z.enum(iconNames),
  name: localized, requiresMeasure: z.boolean(), approval, items: z.array(item).min(1),
});
function duplicates(values: (string | number)[]) {
  return values.filter((value, index) => values.indexOf(value) !== index);
}

export const menuSchema = z.strictObject({
  currency: z.literal("EUR"), categories: z.array(category).min(1),
}).superRefine(({ categories }, context) => {
  const report = (path: (string | number)[], detail: string) =>
    context.addIssue({ code: "custom", path, message: detail });
  for (const key of ["id", "order"] as const) {
    for (const value of duplicates(categories.map((group) => group[key]))) {
      report(["categories"], `Duplicate category ${key}: ${value}`);
    }
  }
  categories.forEach((group, categoryIndex) => {
    const groupPath = ["categories", categoryIndex, "items"];
    for (const key of ["id", "order"] as const) {
      for (const value of duplicates(group.items.map((row) => row[key]))) {
        report(groupPath, `Duplicate item ${key}: ${value}`);
      }
    }
    const offers = group.items.flatMap((row) => [...row.pricing.offers]);
    for (const key of ["id", "order"] as const) {
      for (const value of duplicates(offers.map((entry) => entry[key]))) {
        report(groupPath, `Duplicate offer ${key}: ${value}`);
      }
    }
    group.items.forEach((row, itemIndex) => {
      const rowPath = [...groupPath, itemIndex];
      if (row.categoryId !== group.id || !row.id.startsWith(group.id + "-")) {
        report(rowPath, `Item ${row.id} must belong to ${group.id}`);
      }
      if (row.pricing.offers[0].id !== row.id || row.pricing.offers[0].order !== row.order) {
        report(rowPath, "First offer must retain the item ID and order");
      }
      for (const entry of row.pricing.offers) {
        if (!entry.id.startsWith(group.id + "-")) report(rowPath, `Offer ${entry.id} has the wrong category prefix`);
        if (entry.priceCents === 0 && !entry.approval) report(rowPath, `Offer ${entry.id}: a zero price requires explicit approval`);
        if ((entry.allergens.status === "verified" || entry.allergens.status === "verified-none") && !entry.approval)
          report(rowPath, `Offer ${entry.id}: verified allergens require dated approval`);
        if (entry.unit === "kg" && row.pricing.kind === "fixed") report(rowPath, "Use by-weight pricing for a single kilogram offer");
      }
      if (duplicates(row.dietary).length) report(rowPath, "Duplicate dietary labels");
      if (duplicates(row.source.printedMarks).length) report(rowPath, "Duplicate printed menu marks");
    });
  });
});

const https = z.url({ protocol: /^https$/ }).refine((value) => {
  const url = new URL(value);
  return !url.username && !url.password;
}, "HTTPS links must not contain credentials");

export const restaurantSchema = z.strictObject({
  name: localized, location: localized, region: localized, address: localized.nullable(),
  contact: z.strictObject({
    phone: z.e164().nullable(), directions: https.nullable(),
    facebook: https.nullable(), hours: localized.nullable(),
  }),
  notices: z.strictObject({
    crossContact: localized.nullable(), prices: localized.nullable(), receipt: localized.nullable(),
    complaints: localized.nullable(), oils: localized.nullable(), origin: localized.nullable(),
    operator: localized.nullable(), alcohol: localized.nullable(), privacy: localized.nullable(),
  }),
  printedNotices: z.strictObject({
    preparation: z.array(localized).min(1),
    prices: localized, receipt: localized, complaints: localized,
    alcohol: localized, management: localized,
  }),
  release: z.strictObject({
    approval, brandingApproval: approval, legalApproval: approval, contactApproval: approval,
    canonicalOrigin: https.nullable(), domainApproval: approval, engravingApproval: approval,
  }),
});

export const legendSchema = z.array(z.strictObject({ id: allergyId, name: localized, legend: localized }))
  .length(14).refine((entries) => entries.every((entry, index) => entry.id === index + 1), "Include all 14 allergens in ID order");

export type Menu = z.infer<typeof menuSchema>;
export type MenuCategory = Menu["categories"][number];
export type MenuItem = z.infer<typeof item>;
export type Offer = z.infer<typeof variable>;
export type Restaurant = z.infer<typeof restaurantSchema>;
