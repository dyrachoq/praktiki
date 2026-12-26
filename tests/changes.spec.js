const { test, expect } = require("@playwright/test");
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-18T10:00:00+03:00"));
});
for (const [mode, dir, date] of [
  ["Неделя", -1, "2026-12-09"],
  ["2 недели", 1, "2027-01-01"],
  ["Месяц", -1, "2026-11-18"],
]) {
  test("Удержание у края · " + mode, async ({ page }) => {
    await page.goto("/");
    await page.getByText(mode, { exact: true }).click();
    const src = page.getByText(/OpenSSL/).first();
    await src.scrollIntoViewIfNeeded();
    const box = await src.boundingBox();
    const bounds = await page.locator("#grid").boundingBox();
    const y = box.y + 6;
    await page.mouse.move(box.x + 10, y);
    await page.mouse.down();
    await page.mouse.move(
      dir < 0 ? bounds.x + 12 : bounds.x + bounds.width - 12,
      y,
      { steps: 10 },
    );
    const dest = page.locator('.sheet:not(.parked) [data-day="' + date + '"]');
    await expect(dest).toBeVisible({ timeout: 2700 });
    await page.waitForTimeout(800);
    await dest.scrollIntoViewIfNeeded();
    const d = await dest.boundingBox();
    await page.mouse.move(d.x + 70, d.y + 36, { steps: 8 });
    await page.mouse.up();
    await expect(dest).toContainText("OpenSSL");
    await expect(page.locator(".parked")).toHaveCount(0);
  });
}
test("Перенос с 21 на 17 декабря в режиме двух недель", async ({ page }) => {
  await page.goto("/");
  await page.getByText("2 недели", { exact: true }).click();
  await page.locator(".create").click();
  await page.fill("#personal [name=title]", "ЛР № 9");
  await page.fill("#personal [name=due]", "2026-12-21");
  await page.click("#personal [type=submit]");
  await page.getByTitle("Назад").click();
  await page.getByTitle("Вперёд").click();
  const src = page
    .locator('[data-day="2026-12-21"] .card')
    .filter({ hasText: "ЛР № 9" });
  const b = await src.boundingBox(),
    grid = await page.locator("#grid").boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + 30);
  await page.mouse.down();
  await page.mouse.move(grid.x + 15, b.y + 30, { steps: 10 });
  const dest = page.locator('[data-day="2026-12-17"]');
  await expect(dest).toBeVisible();
  const target = await dest.boundingBox();
  await page.mouse.move(target.x + 50, target.y + 45, { steps: 10 });
  await page.mouse.up();
  await expect(dest).toContainText("ЛР № 9");
  await dest.getByText("ЛР № 9").click();
  await expect(page.locator("#personal [name=due]")).toHaveValue("2026-12-21");
  await expect(page.locator("#personal [name=day]")).toHaveValue("2026-12-17");
});
test("Своё задание сохраняется, редактируется и удаляется", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".create").click();
  const f = page.locator("#personal");
  await f.locator("[name=title]").fill("ЛР № 9");
  await f.locator("[name=teacher]").fill("Иван Петров");
  await f.locator("[name=course]").fill("Программирование");
  await f.locator("[name=desc]").fill("Приложить отчёт");
  await f.locator("[name=due]").fill("2026-12-21");
  await f.locator("[name=day]").fill("2026-12-17");
  await f.locator("[name=time]").fill("08:30");
  await page.screenshot({ path: ".local/form.png" });
  await f.locator("[type=submit]").click();
  await page.reload();
  const task = page
    .locator('[data-day="2026-12-17"] .card')
    .filter({ hasText: "ЛР № 9" });
  await expect(task).toContainText("08:30");
  await task.click();
  await expect(f.locator("[name=teacher]")).toHaveValue("Иван Петров");
  await f.locator("[name=done]").check();
  await f.locator("[type=submit]").click();
  await expect(task.locator(".check")).toHaveAttribute("title", "Выполнено");
  await task.click();
  page.once("dialog", (d) => d.accept());
  await f.locator(".remove").click();
  await expect(task).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".card")).toHaveCount(12);
});
test("Сохранённые задания доступны сразу, обновление сохраняет правки", async ({
  page,
}) => {
  const t = {
    id: "123/42",
    title: "Пример",
    course: "Курс",
    teacher: "",
    desc: "",
    due: "2026-12-18T14:00:00Z",
    created: "2026-12-13T21:00:00Z",
    status: "CREATED",
    mine: [],
    materials: [],
    url: "",
  };
  await page.route("**/api/session", (r) =>
    r.fulfill({ json: { enabled: true, signedIn: true, name: "Тест" } }),
  );
  await page.route("**/api/tasks", (r) =>
    r.fulfill({ json: { tasks: [t], plans: {}, refresh: true } }),
  );
  let release;
  const waiting = new Promise((resolve) => (release = resolve));
  await page.route("**/api/classroom", async (r) => {
    await waiting;
    await r.fulfill({
      body:
        JSON.stringify({ tasks: [{ ...t, title: "Обновлено" }] }) +
        '\n{"complete":true}\n',
    });
  });
  await page.route("**/api/plan/123/42", (r) => r.fulfill({ status: 204 }));
  await page.goto("/");
  const dest = page.locator('[data-day="2026-12-17"]');
  await page.getByText("Пример").dragTo(dest);
  await expect(dest).toContainText("Пример");
  release();
  await expect(dest).toContainText("Обновлено");
});
