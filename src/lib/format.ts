import type { Locale } from "./schema.ts";

export const routes = { el: "/", en: "/en/" } satisfies Record<Locale, string>;
const formatters = {
  el: new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR", minimumFractionDigits: 2 }),
  en: new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", minimumFractionDigits: 2 }),
};
export function formatPrice(cents: number, locale: Locale) {
  return formatters[locale].format(cents / 100);
}
