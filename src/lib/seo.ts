import type { Locale, Restaurant } from "./schema.ts";

export function structuredData(restaurant: Restaurant, locale: Locale, url: string) {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Restaurant",
    "@id": new URL("/#restaurant", url).href,
    name: restaurant.name[locale],
    url: new URL("/", url).href,
    hasMenu: { "@type": "Menu", url, inLanguage: locale },
    address: {
      "@type": "PostalAddress",
      streetAddress: restaurant.address?.[locale],
      addressLocality: restaurant.location[locale],
      addressRegion: restaurant.region[locale],
      addressCountry: "GR",
    },
    telephone: restaurant.contact.phone,
    ...(restaurant.contact.facebook ? { sameAs: [restaurant.contact.facebook] } : {}),
  }).replace(/</g, "\\u003c");
}
