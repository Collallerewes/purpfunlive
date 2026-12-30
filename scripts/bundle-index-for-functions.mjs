#!/usr/bin/env node
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "index.html");
const out = path.join(root, "functions", "_shared", "index-bundled.js");
const html = fs.readFileSync(src, "utf8");
if (!html.includes('data-build="pumpdeck-2026"')) {
  console.error("index.html missing pumpdeck-2026 marker");
  process.exit(1);
}
fs.writeFileSync(
  out,
  "/** Auto-generated — run: node scripts/bundle-index-for-functions.mjs */\nexport const INDEX_HTML = " +
    JSON.stringify(html) +
    ";\n",
  "utf8"
);
console.log("Wrote", path.relative(root, out), "(" + html.length + " bytes)");