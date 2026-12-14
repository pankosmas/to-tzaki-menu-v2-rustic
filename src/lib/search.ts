export function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/ς/g, "σ").replace(/[^a-z0-9α-ω]+/g, " ").trim();
}

export function searchTerms(value: string) {
  return normalizeSearch(value).split(" ").filter(Boolean);
}
