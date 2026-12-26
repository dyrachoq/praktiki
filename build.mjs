import { build } from "esbuild";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
const from = "node_modules/@fontsource-variable/manrope/";
for (const lang of ["cyrillic", "latin"])
  copyFileSync(
    from + "files/manrope-" + lang + "-wght-normal.woff2",
    "web/" + lang + ".woff2",
  );
copyFileSync(from + "LICENSE", "web/Manrope-LICENSE.txt");
copyFileSync("node_modules/lucide-static/LICENSE", "web/Lucide-LICENSE.txt");
const names = new Set(
  Array.from(
    readFileSync("src/app.ts", "utf8").matchAll(/icon\(['"]([\w-]+)['"]/g),
  ).map((m) => m[1]),
);
let symbols = "";
for (const name of names) {
  const raw = readFileSync(
    "node_modules/lucide-static/icons/" + name + ".svg",
    "utf8",
  );
  symbols +=
    '<symbol id="' +
    name +
    '" viewBox="0 0 24 24">' +
    raw.slice(
      raw.indexOf(">", raw.indexOf("<svg")) + 1,
      raw.indexOf("</svg>"),
    ) +
    "</symbol>";
}
writeFileSync(
  "web/icons.svg",
  '<svg xmlns="http://www.w3.org/2000/svg">' + symbols + "</svg>",
);
await build({
  entryPoints: ["src/app.ts"],
  bundle: true,
  format: "esm",
  outfile: "web/app.js",
  target: "es2022",
});
