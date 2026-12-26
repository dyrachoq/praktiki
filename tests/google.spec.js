const { test, expect } = require("@playwright/test");
test("личный план с ответами тестового сервера", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-18T10:00:00+03:00"));
  await page.route("**/api/session", (r) =>
    r.fulfill({ json: { enabled: true, signedIn: true, name: "Иван Иванов" } }),
  );
  const task = {
    id: "123/42",
    title: "Работа <1>",
    course: "Курс",
    teacher: "Иван Петров",
    desc: "Описание",
    due: "2026-12-17T22:00:00Z",
    created: "2026-12-13T21:00:00Z",
    status: "TURNED_IN",
    mine: [],
    materials: [{ title: "Документ", url: "https://example.com/doc" }],
    url: "https://classroom.google.com/",
  };
  await page.route("**/api/tasks", (r) =>
    r.fulfill({ json: { tasks: [task], plans: {} } }),
  );
  let saved;
  await page.route("**/api/plan/123/42", (r) => {
    saved = r.request().postDataJSON();
    return r.fulfill({ status: 204 });
  });
  await page.goto("/");
  const friday = page.locator('[data-day="2026-12-18"]');
  await expect(friday).toContainText("01:00");
  await friday.getByText("Работа <1>").click();
  await expect(page.getByText("Документ")).toHaveAttribute(
    "href",
    "https://example.com/doc",
  );
  await expect(page.getByText("Перейти в Classroom")).toHaveAttribute(
    "href",
    task.url,
  );
  await page.locator("#day").fill("2026-12-15");
  await page.getByText("Сохранить").click();
  await expect(page.locator('[data-day="2026-12-15"]')).toContainText(
    "Работа <1>",
  );
  expect(saved).toEqual({ day: "2026-12-15", priority: 0, color: -1 });
});
