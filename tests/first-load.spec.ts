import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

const luminance = (color: string) => {
  const [r, g, b] = color
    .match(/[\d.]+/g)!
    .slice(0, 3)
    .map((v) => +v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

// Le HTML pré-rendu est lisible avant React : il ne doit pas laisser place à un écran
// d’attente, même quand le code de la page arrive bien après le reste.
for (const { path, chunk } of [
  { path: "restaurants-commerces/", chunk: "RestaurantLanding" },
  { path: "portfolios-chercheurs/", chunk: "AcademicLanding" },
  { path: "projets/samantha/", chunk: "SamanthaCaseStudy" },
  { path: "projets/kasa/", chunk: "KasaCaseStudy" },
  { path: "projets/nina/", chunk: "NinaCaseStudy" },
  { path: "projets/atelier-pizza/", chunk: "AtelierPizzaCaseStudy" },
]) {
  test(`${path} stays readable while its code loads`, async ({ page }) => {
    let served = false;
    await page.route(new RegExp(`/${chunk}-[^/]+\\.js$`), async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 600));
      served = true;
      await route.continue();
    });
    await page.addInitScript(() => {
      const state = window as unknown as { missing: number; prerendered?: Element };
      state.missing = 0;
      // Chaque changement du DOM est observé, donc même un écran d’attente très bref.
      new MutationObserver(() => {
        const title = document.querySelector("main h1");
        state.prerendered ??= title ?? undefined;
        if (state.prerendered && !title) state.missing++;
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto(path);
    // React a pris le relais : le titre pré-rendu a été remplacé par le sien.
    await page.waitForFunction(() => {
      const { prerendered } = window as unknown as { prerendered?: Element };
      const title = document.querySelector("main h1");
      return !!title && !!prerendered && title !== prerendered;
    });
    expect(served).toBe(true);
    expect(
      await page.evaluate(() => (window as never as { missing: number }).missing),
    ).toBe(0);
  });
}

test("section labels stay readable on light backgrounds, whatever page came first", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const sections = [
    { path: "projets/kasa/", section: ".kasa-journey" },
    { path: "projets/nina/", section: ".nina-gallery-section" },
    { path: "projets/atelier-pizza/", section: ".atelier-bite" },
  ];
  const check = async (section: string) => {
    const label = page.locator(`${section} .eyebrow`).first();
    await expect(label).toBeAttached();
    const colors = await label.evaluate((el) => {
      let node: Element | null = el;
      const transparent = "rgba(0, 0, 0, 0)";
      while (node && getComputedStyle(node).backgroundColor === transparent)
        node = node.parentElement;
      return [getComputedStyle(el).color, getComputedStyle(node!).backgroundColor];
    });
    expect(contrast(colors[0], colors[1]), section).toBeGreaterThanOrEqual(4.5);
  };
  for (const { path, section } of sections) {
    await page.goto(path);
    await check(section);
  }
  // Navigation interne : les styles se chargent alors dans un autre ordre.
  await page.goto("projets/samantha/");
  await page.locator(".case-back, .case-study a[href$='#work']").first().click();
  for (const { path, section } of sections) {
    await page.locator(`main a[href$="${path}"]`).first().click();
    await check(section);
    await page.goBack();
  }
});

test("French punctuation never starts a line alone", () => {
  const catalog = JSON.parse(readFileSync("src/locales/FR.json", "utf8"));
  const breakable = Object.values<string>(catalog).filter((text) =>
    / [?!:;»€]/.test(text),
  );
  expect(breakable).toEqual([]);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("the planner buttons keep a steady look and a centred label", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("");
    await page.locator(".hero .button.primary").first().tap();
    const next = page.locator(".builder-bottom .button.primary");
    const background = () =>
      next.evaluate((el) => getComputedStyle(el).backgroundImage.replace(/\s/g, ""));
    const initial = await background();
    await next.tap();
    const brief = page.locator("dialog textarea");
    await brief.fill("Un site pour mon café de quartier.");
    await page.waitForTimeout(400);
    expect(await background()).toBe(initial);
    await next.tap();
    const email = page.locator('dialog input[type="email"]');
    await expect(email).toHaveAttribute("placeholder", "alex@exemple.fr");
    await email.fill("alex@example.com");
    await page.locator('dialog input[autocomplete="name"]').fill("Alex");
    await next.tap();
    await expect(page.locator(".final-actions")).toBeVisible();
    // Marges égales de part et d’autre de l’icône et du libellé.
    const offset = await next.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const [outer, inner] = [el.getBoundingClientRect(), range.getBoundingClientRect()];
      return Math.abs(inner.left - outer.left - (outer.right - inner.right));
    });
    const free = await next.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return el.getBoundingClientRect().width - range.getBoundingClientRect().width;
    });
    expect(offset).toBeLessThanOrEqual(2);
    expect(free).toBeGreaterThan(60); // groupés au centre, pas écartés vers les bords
  });
});
