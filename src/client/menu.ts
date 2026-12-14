import { searchTerms, normalizeSearch } from "../lib/search.ts";

const navigation = document.querySelector<HTMLElement>("[data-categories]");
const field = document.querySelector<HTMLInputElement>("#menu-search");
const panel = document.querySelector<HTMLElement>("[data-search-panel]");
const clearButton = document.querySelector<HTMLButtonElement>("[data-clear]");
const resetButton = document.querySelector<HTMLButtonElement>("[data-reset]");
const empty = document.querySelector<HTMLElement>("[data-empty]");
const results = document.querySelector<HTMLElement>("[data-results]");

if (navigation && field && panel && clearButton && resetButton && empty && results) {
  enhanceMenu({ navigation, field, panel, clearButton, resetButton, empty, results });
}

function fragmentContext() {
  const [anchor, parameters] = location.hash.slice(1).split("?", 2);
  return { anchor, query: new URLSearchParams(parameters).get("q") };
}

function enhanceMenu({ navigation, field, panel, clearButton, resetButton, empty, results }: {
  navigation: HTMLElement; field: HTMLInputElement; panel: HTMLElement;
  clearButton: HTMLButtonElement; resetButton: HTMLButtonElement; empty: HTMLElement; results: HTMLElement;
}) {
  const links = Array.from(navigation.querySelectorAll<HTMLAnchorElement>("a[href^='#']"));
  const tabs = navigation.querySelector<HTMLElement>("[data-group-tabs]");
  const groupButtons = Array.from(navigation.querySelectorAll<HTMLButtonElement>("[data-group-tab]"));
  const strips = Array.from(navigation.querySelectorAll<HTMLElement>("[data-category-rail]"));
  const languageLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-language]:not([aria-current])"));
  const guide = document.getElementById("allergens");
  const information = document.getElementById("menu-info");
  const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-section]")).map((section) => ({
    section,
    rows: Array.from(section.querySelectorAll<HTMLElement>("[data-row]")).map((row) => ({
      row, searchable: normalizeSearch(row.dataset.search ?? ""),
    })),
  }));
  let active: string | undefined;
  let queued = false;
  let rememberedSection = "";
  let selectedGroup = "0";

  function showGroup(group: string) {
    selectedGroup = group;
    for (const button of groupButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.groupTab === group));
    }
    for (const strip of strips) strip.hidden = strip.dataset.group !== group;
  }

  function setCurrent(next: string | undefined) {
    if (active === next) return;
    active = next;
    for (const link of links) {
      if (link.hash.slice(1) === active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }

    const activeLink = links.find((link) => link.hash.slice(1) === active);
    const strip = activeLink?.closest<HTMLElement>("[data-category-rail]");
    if (!activeLink || !strip || navigation.contains(document.activeElement)) return;
    const group = strip.dataset.group;
    if (group && group !== selectedGroup) showGroup(group);
    const linkBox = activeLink.getBoundingClientRect();
    const stripBox = strip.getBoundingClientRect();
    if (linkBox.left < stripBox.left + 12 || linkBox.right > stripBox.right - 12) {
      strip.scrollLeft += linkBox.left - stripBox.left - 24;
    }
  }

  function synchronizeLocation() {
    queued = false;
    const visible = sections.filter(({ section }) => !section.hidden);
    const sticky = navigation.parentElement;
    const anchorLine = Math.max(12, (sticky?.getBoundingClientRect().bottom ?? 0) + 12);
    const activeInformation = [guide, information].find((entry) => entry && entry.getBoundingClientRect().top <= anchorLine);
    let current = activeInformation ? undefined : visible[0];
    if (!activeInformation) {
      for (const entry of visible) {
        if (entry.section.getBoundingClientRect().top > anchorLine) break;
        current = entry;
      }
    }
    setCurrent(current?.section.id);
    const { anchor: urlHash } = fragmentContext();
    const target = document.getElementById(urlHash);
    const focusedSection = target?.closest<HTMLElement>("[data-section]");
    const atIntroduction = !field.value.trim() && (visible[0]?.section.getBoundingClientRect().top ?? 0) > anchorLine;
    let hash: string | undefined;
    if (atIntroduction) {
      hash = urlHash === "top" ? "" : focusedSection || urlHash === "allergens" || urlHash === "menu-info" ? urlHash : rememberedSection;
    } else {
      hash = activeInformation ? activeInformation.id
        : focusedSection && focusedSection.id === current?.section.id && !target?.closest<HTMLElement>("[data-row]")?.hidden
          ? urlHash : current?.section.id;
      if (!field.value.trim()) rememberedSection = hash ?? "";
    }
    for (const link of languageLinks) {
      const url = new URL(link.pathname, location.origin);
      const query = field.value.trim();
      const parameters = query ? "?" + new URLSearchParams({ q: query }) : "";
      url.hash = (hash ?? "") + parameters;
      link.href = url.pathname + url.hash;
    }
  }

  function queueSynchronization() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(synchronizeLocation);
    }
  }

  function updateResults() {
    const terms = searchTerms(field.value);
    const searching = field.value.trim() !== "";
    let count = 0;
    for (const { section, rows } of sections) {
      let matches = 0;
      for (const { row, searchable } of rows) {
        const match = !searching || (terms.length > 0 && terms.every((term) => searchable.includes(term)));
        row.hidden = !match;
        if (match) matches++;
      }
      section.hidden = matches === 0;
      count += matches;
    }
    results.textContent = !searching ? "" : count === 1 ? results.dataset.single ?? ""
      : (results.dataset.plural ?? "").replace("{count}", String(count));
    empty.hidden = count !== 0;
    clearButton.hidden = !field.value;
    navigation.hidden = searching;
    synchronizeLocation();
  }

  function clearFilter() {
    field.value = "";
    const { anchor, query } = fragmentContext();
    if (query !== null) {
      const cleanUrl = new URL(location.href);
      cleanUrl.hash = anchor;
      history.replaceState(null, "", cleanUrl);
    }
    updateResults();
  }

  function reset() {
    field.focus();
    clearFilter();
  }

  const context = fragmentContext();
  field.value = (context.query ?? "").slice(0, field.maxLength);
  panel.hidden = false;
  if (tabs) tabs.hidden = false;
  showGroup(selectedGroup);
  updateResults();
  field.addEventListener("input", updateResults);
  field.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && field.value) {
      event.preventDefault();
      reset();
    }
  });
  clearButton.addEventListener("click", reset);
  resetButton.addEventListener("click", reset);
  for (const button of groupButtons) {
    button.addEventListener("click", () => {
      const group = button.dataset.groupTab;
      if (group) showGroup(group);
    });
  }
  navigation.addEventListener("click", (event) => {
    const link = (event.target as Element).closest("a");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const category = link.hash.slice(1);
    const entry = sections.find(({ section }) => section.id === category);
    if (entry?.section.hidden) clearFilter();
    setCurrent(category);
  });
  window.addEventListener("scroll", queueSynchronization, { passive: true });
  window.addEventListener("resize", queueSynchronization);
  window.addEventListener("hashchange", queueSynchronization);

  if (field.value && context.anchor) {
    const target = document.getElementById(context.anchor);
    if (target && !target.closest("[hidden]")) target.scrollIntoView();
  }
}
