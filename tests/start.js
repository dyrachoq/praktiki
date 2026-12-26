const { spawn } = require("node:child_process");
module.exports = async function start() {
  const server = spawn(".local/preview.exe", [], {
    env: {
      ...process.env,
      LISTEN: "127.0.0.1:18787",
      APP_URL: "http://localhost:18787",
      GOOGLE_CLIENT_ID: "",
      GOOGLE_CLIENT_SECRET: "",
    },
    windowsHide: true,
    stdio: "inherit",
  });
  for (let i = 0; i < 60; i++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    if (server.exitCode !== null) throw Error("Cannot start test server");
    try {
      if ((await fetch("http://127.0.0.1:18787/api/session")).ok)
        return async () => {
          server.kill();
        };
    } catch {}
  }
  server.kill();
  throw Error("Server did not start");
};
