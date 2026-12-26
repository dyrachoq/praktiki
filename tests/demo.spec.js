const { test, expect } = require("@playwright/test");
test("Публичное демо работает без API и ищет по всем неделям", async ({
  page,
}) => {
  const requests = [];
  page.on("request", (r) => {
    if (/\/(api|auth)\//.test(r.url())) requests.push(r.url());
  });
  await page.goto("/?demo");
  await expect(page.locator(".card")).toHaveCount(12);
  await page.keyboard.press("/");
  const input = page.getByRole("searchbox");
  await input.fill("другая дисциплина");
  await expect(page.locator(".counter")).toHaveText("Ничего не найдено");
  await input.fill("соколова openssl");
  await expect(page.locator(".result")).toHaveCount(1);
  await input.press("Enter");
  await expect(page.locator("#modal-title")).toContainText("OpenSSL");
  await page.keyboard.press("Escape");
  await page.locator(".inbox").click();
  await input.fill("портфолио");
  await expect(page.locator(".result")).toHaveCount(1);
  await page.getByTitle("Закрыть").click();
  await page.locator(".profile").click();
  await expect(page.locator("#popup a")).toHaveAttribute(
    "href",
    "https://github.com/dyrachoq/praktiki",
  );
  expect(requests).toEqual([]);
});
test("Мобильная шапка помещается на узком экране", async ({ page }) => {
  await page.goto("/?demo");
  for (const width of [320, 375, 390, 640, 768]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.locator(".search")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});
