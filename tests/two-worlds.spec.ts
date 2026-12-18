import { test, expect, type Page } from "@playwright/test";

async function scrollWorlds(page: Page, progress: number) {
  await page.evaluate((value) => {
    const track = document.querySelector<HTMLElement>(".tw-track")!;
    const start = track.getBoundingClientRect().top + scrollY;
    scrollTo({
      top: start + (track.offsetHeight - innerHeight) * value,
      behavior: "instant",
    });
  }, progress);
}
const opacity = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => Number(getComputedStyle(el).opacity));

test("home splits into two worlds that lead to the specialised pages", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("en/");
  const section = page.locator(".tw-section");
  await expect(section).toHaveAttribute("data-scene", "animated");
  await scrollWorlds(page, 0);
  await expect.poll(() => opacity(page, ".tw-question")).toBeGreaterThan(0.95);
  await expect
    .poll(() => opacity(page, ".tw-world-academic .tw-veil"))
    .toBeGreaterThan(0.95);
  await scrollWorlds(page, 1);
  await expect(section).toHaveAttribute("data-phase", "worlds");
  await expect.poll(() => opacity(page, ".tw-question")).toBeLessThan(0.05);
  await expect
    .poll(() => opacity(page, ".tw-world-restaurants .tw-veil"))
    .toBeLessThan(0.05);
  await page
    .getByRole("link", { name: /Discover websites for restaurants and shops/ })
    .click();
  await expect(page).toHaveURL(/\/website\/en\/restaurants-shops\/$/);
});

test("after a refresh mid-split, scrolling back joins the two halves again", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("en/");
  await expect(page.locator(".tw-section")).toHaveAttribute("data-scene", "animated");
  // En plein écartement, un redimensionnement force le recalcul de ScrollTrigger.
  await scrollWorlds(page, 0.5);
  await page.waitForTimeout(800);
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.waitForTimeout(600);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(600);
  await scrollWorlds(page, 0);
  const gap = () =>
    page.evaluate(() => {
      const a = document.querySelector(".tw-world-academic")!.getBoundingClientRect();
      const b = document.querySelector(".tw-world-restaurants")!.getBoundingClientRect();
      return Math.abs(b.left - a.right);
    });
  await expect.poll(gap).toBeLessThan(2);
});

for (const viewport of [
  { width: 1024, height: 700 },
  { width: 1230, height: 760 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
]) {
  test(`the question stays inside the card at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("");
    await expect(page.locator(".tw-section")).toHaveAttribute("data-scene", "animated");
    await page.evaluate(() => document.fonts.ready);
    await scrollWorlds(page, 0);
    await page.waitForTimeout(800);
    const fit = await page.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector(".tw-question h2")!);
      const text = range.getBoundingClientRect();
      const eyebrow = document
        .querySelector(".tw-question .eyebrow")!
        .getBoundingClientRect();
      const left = document
        .querySelector(".tw-world-academic")!
        .getBoundingClientRect().left;
      const right = document
        .querySelector(".tw-world-restaurants")!
        .getBoundingClientRect().right;
      return {
        margin: Math.min(text.left - left, right - text.right),
        eyebrowOffset: Math.abs(eyebrow.left + eyebrow.width / 2 - (left + right) / 2),
      };
    });
    expect(fit.margin).toBeGreaterThanOrEqual(60);
    expect(fit.eyebrowOffset).toBeLessThanOrEqual(2);
  });
}

test("on a phone the two worlds are plain stacked links", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("");
  await expect(page.locator(".tw-section")).toHaveAttribute("data-scene", "static");
  await expect(page.locator(".tw-question p:not(.eyebrow)")).toBeHidden();
  const academic = page.locator(".tw-world-academic");
  const restaurants = page.locator(".tw-world-restaurants");
  await expect(academic).toHaveAttribute("href", "/website/portfolios-chercheurs/");
  await expect(restaurants).toHaveAttribute("href", "/website/restaurants-commerces/");
  const a = (await academic.boundingBox())!;
  const r = (await restaurants.boundingBox())!;
  expect(r.y).toBeGreaterThanOrEqual(a.y + a.height);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  await academic.click();
  await expect(page).toHaveURL(/\/website\/portfolios-chercheurs\/$/);
});

test("footer links reach both specialised pages in the current language", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("en/");
  const footer = page.locator(".site-footer");
  await expect(footer.getByRole("link", { name: "Research portfolios" })).toHaveAttribute(
    "href",
    "/website/en/academic-portfolios/",
  );
  await footer.getByRole("link", { name: "Restaurants & shops" }).click();
  await expect(page).toHaveURL(/\/website\/en\/restaurants-shops\/$/);
});
