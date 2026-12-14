import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const locales = [
  { route: "/", lang: "el", heading: "Ορεκτικά", search: "Αναζήτηση στον κατάλογο", switchTo: "English" },
  { route: "/en/", lang: "en", heading: "Appetizers", search: "Search the menu", switchTo: "Ελληνικά" },
];

test.describe("static menu", () => {
  test.use({ javaScriptEnabled: false });

  for (const locale of locales) {
    test(`${locale.lang} serves the full menu and category links without JavaScript`, async ({ page }) => {
      await page.goto(locale.route);
      await expect(page.locator("html")).toHaveAttribute("lang", locale.lang);
      await expect(page.locator("#preview-notice p[lang]")).toHaveCount(2);
      await expect(page.locator("[data-section]")).toHaveCount(14);
      await expect(page.locator("[data-row]")).toHaveCount(88);
      await expect(page.getByRole("link", { name: locale.switchTo })).toBeVisible();
      await page.getByRole("link", { name: locale.heading, exact: true }).click();
      await expect(page).toHaveURL(/#c1$/);
      await expect(page.getByRole("heading", { name: locale.heading, exact: true })).toBeVisible();
    });
  }
});

test("search, group navigation and language switching preserve context", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Ποτά", exact: true }).click();
  await page.getByRole("link", { name: "Αναψυκτικά", exact: true }).click();
  await expect(page).toHaveURL(/#c10$/);
  await expect(page.getByRole("link", { name: "English", exact: true })).toHaveAttribute("href", "/en/#c10");
  await page.getByRole("link", { name: "English", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/#c10$/);
  const search = page.getByRole("searchbox", { name: "Search the menu" });
  await search.fill("ΓΙΓΑΝΤΕΣ");
  await expect(page.getByRole("status")).toHaveText("2 results");
  await search.fill("ΓΙΓΑΝΤΕΣ λουκανικο");
  await expect(page.getByRole("status")).toHaveText("1 result");
  await expect(page.locator("[data-row]:visible")).toHaveCount(1);
  await search.fill("not-a-menu-item");
  await expect(page.getByText("No dishes or drinks found")).toBeVisible();
  await page.getByRole("button", { name: "Show the full menu" }).click();
  await expect(page.locator("[data-row]:visible")).toHaveCount(88);
  await expect(search).toBeFocused();
});

for (const locale of locales) {
  test(`${locale.lang} fits a 320px viewport and passes the automated accessibility scan`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto(locale.route);
    await expect(page.getByRole("searchbox", { name: locale.search })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(errors).toEqual([]);
  });
}
