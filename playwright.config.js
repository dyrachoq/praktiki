const { defineConfig } = require("@playwright/test");
module.exports = defineConfig({
  testDir: "tests",
  workers: 1,
  use: {
    baseURL: "http://localhost:18787",
    channel: process.env.CI ? undefined : "chrome",
    locale: "ru-RU",
    viewport: { width: 1440, height: 900 },
    timezoneId: "Europe/Moscow",
  },
  globalSetup: require.resolve("./tests/start.js"),
});
