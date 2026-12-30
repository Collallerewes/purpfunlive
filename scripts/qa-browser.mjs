#!/usr/bin/env node
import { chromium } from "playwright";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import http from "http";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PORT = 8792;
const MINT = "Gbu7JAKhTVtGyRryg8cYPiKNhonXpUqbrZuCDjfUpump";
const OUT = "/opt/cursor/artifacts";

function waitFor(url, ms = 15000) {
  const end = Date.now() + ms;
  return new Promise((resolve, reject) => {
    (function tick() {
      http.get(url, (res) => {
        res.resume();
        if (res.statusCode === 200) resolve();
        else if (Date.now() > end) reject(new Error("timeout " + url));
        else setTimeout(tick, 200);
      }).on("error", () => {
        if (Date.now() > end) reject(new Error("timeout " + url));
        else setTimeout(tick, 200);
      });
    })();
  });
}

const server = spawn("python3", ["server.py"], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(PORT) },
  stdio: ["ignore", "pipe", "pipe"]
});

const results = { introModal: false, joinLive: false, ogStatic: false, ogDynamic: false, frameLoads: false };

try {
  await waitFor(`http://127.0.0.1:${PORT}/`);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "networkidle" });
  const howOpen = await page.locator("#pfDeckGate.is-shown").isVisible();
  if (!howOpen) throw new Error("gate layer should start visible on first visit");
  await page.screenshot({ path: path.join(OUT, "onboard-popup-reference.png"), fullPage: false });
  await page.locator("#pfGateAck").click();
  await page.waitForTimeout(300);
  const howClosed = !(await page.locator("#pfDeckGate.is-shown").isVisible());
  results.introModal = howClosed;
  await page.screenshot({ path: path.join(OUT, "qa-after-intro-dismiss.png"), fullPage: false });

  await page.locator(".stream-lock-btn").click();
  await page.waitForSelector("#pfInteractLayer", { state: "visible", timeout: 5000 });
  const frameSrc = await page.locator("#pfInteractFrame").getAttribute("src");
  results.joinLive = frameSrc && frameSrc.includes("frame.html");
  results.frameLoads = await page.frameLocator("#pfInteractFrame").locator("h1").isVisible();
  await page.screenshot({ path: path.join(OUT, "qa-join-live-loader.png"), fullPage: false });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    try {
      localStorage.setItem("pfdeck_gate_ok", "1");
    } catch (e) {}
  });
  await page.reload({ waitUntil: "networkidle" });
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return doc.scrollWidth - doc.clientWidth;
  });
  results.mobileLayout = overflow <= 2;
  await page.screenshot({ path: path.join(OUT, "qa-mobile-390.png"), fullPage: true });

  await browser.close();

  const ogStatic = await fetch(`http://127.0.0.1:${PORT}/og.png`);
  results.ogStatic = ogStatic.ok && (await ogStatic.arrayBuffer()).byteLength > 10000;
  fs.copyFileSync(path.join(ROOT, "og.png"), path.join(OUT, "og-preview-static.png"));

  const { createRequire } = await import("module");
  const req = createRequire(import.meta.url);
  const og = req("../api/og.js");
  const pageFn = req("../api/page.js");
  await new Promise((resolve) => {
    og({ url: "/api/og?ca=" + MINT }, {
      setHeader() {},
      end(buf) {
        fs.writeFileSync(path.join(OUT, "og-preview-mint.png"), buf);
        results.ogDynamic = Buffer.isBuffer(buf) && buf[0] === 0x89;
        resolve();
      }
    });
  });
  let stamped = "";
  pageFn(
    { url: "/api/page?ca=" + MINT, headers: { host: "preview.pages.dev", "user-agent": "Mozilla/5.0" } },
    {
      setHeader() {},
      end(b) {
        stamped = String(b);
      }
    }
  );
  results.ogMetaMint = /og:image.*\/api\/og\?ca=/.test(stamped);

  console.log(JSON.stringify({ pass: Object.values(results).every(Boolean), results }, null, 2));
  if (!Object.values(results).every(Boolean)) process.exit(1);
} finally {
  server.kill("SIGTERM");
}