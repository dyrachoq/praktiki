const { test, expect } = require("@playwright/test");
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-18T10:00:00+03:00"));
  await page.goto("/");
  await expect(page.locator(".card")).toHaveCount(12);
  await page.evaluate(() => document.fonts.ready);
});
test("перенос, исходный срок и настройки", async ({ page }) => {
  await page.screenshot({ path: ".local/desktop.png" });
  const fri = page.locator('[data-day="2026-12-18"]'),
    tue = page.locator('[data-day="2026-12-15"]');
  await fri.getByText(/OpenSSL/).dragTo(tue);
  const task = tue.locator(".card").filter({ hasText: "OpenSSL" });
  await expect(task).toBeVisible();
  await page.reload();
  await task.hover();
  await expect(fri.locator(".ghost")).toHaveCSS("opacity", "0.5");
  await page.screenshot({ path: ".local/moved.png" });
  await task.click();
  await expect(page.locator("dialog")).toContainText("18 декабря");
  await page.selectOption("#rank", "1");
  await page.getByTitle("Мятный").click();
  await page.screenshot({ path: ".local/detail.png" });
  await page.getByText("Сохранить").click();
  await expect(task).toHaveClass(/c1/);
  await expect(task.locator(".p1")).toBeVisible();
  await page.getByText("Фильтры", { exact: true }).first().click();
  await page.locator("[data-field=teacher]").check();
  await expect(task).toContainText("Соколова");
  await page.keyboard.press("Escape");
  await page.getByText("2 недели").click();
  await expect(page.locator("section")).toHaveCount(14);
  await page.getByText("Месяц", { exact: true }).click();
  await expect(page.locator("section")).toHaveCount(35);
});
test("мобильная версия и задание без срока", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.locator("section")).toHaveCount(7);
  await page.screenshot({ path: ".local/mobile.png" });
  await page.locator(".inbox").click();
  await page.getByText("Портфолио проектов").click();
  await page.locator("#day").fill("2026-12-17");
  await page.getByText("Сохранить").click();
  await expect(page.locator('[data-day="2026-12-17"]')).toContainText(
    "Портфолио",
  );
  await expect(page.locator(".inbox em")).toHaveText("1");
});
