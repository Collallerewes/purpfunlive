const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const W = 1200;
const H = 630;
const CA_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const BG = [8, 12, 10, 255];
const WHITE = [246, 246, 244, 255];
const NAME = [214, 216, 218, 255];
const MUTED = [168, 172, 168, 255];
const GREEN = [134, 239, 172, 255];
const GREEN_DEEP = [18, 92, 52, 255];
const RED = [255, 92, 108, 255];

let FONTS = null;
let assetProvider = null;

function readBundledAsset(name, encoding) {
  if (assetProvider) {
    const out = assetProvider(name, encoding);
    if (out != null) return out;
  }
  const file = assetPath(name);
  return encoding ? fs.readFileSync(file, encoding) : fs.readFileSync(file);
}

async function handler(req, res) {
  const ca = queryCa(req);
  try {
    const png = await renderCard(ca);
    res.statusCode = 200;
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", "public, max-age=120, s-maxage=300");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.end(png);
  } catch (err) {
    const png = await renderCard("");
    res.statusCode = 200;
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", "public, max-age=30");
    res.end(png);
  }
}

module.exports = handler;

function queryCa(req) {
  const raw = String((req && req.url) || "");
  const q = raw.split("?")[1] || "";
  const params = new URLSearchParams(q);
  const v = String(params.get("ca") || params.get("token") || params.get("mint") || "").trim();
  return CA_RE.test(v) ? v : "";
}

async function renderCard(ca) {
  const token = ca ? await loadToken(ca) : emptyToken();
  const logo = token.image ? await loadLogo(token.image) : null;
  return drawCard(token, logo);
}

function emptyToken() {
  return { symbol: "TOKEN", name: "Token", marketCap: 0, change: 0, hasChange: false, series: [] };
}

async function loadToken(ca) {
  const [dex, pools, jup] = await Promise.all([
    getJson("https://api.dexscreener.com/latest/dex/tokens/" + ca, 1800),
    getJson("https://api.geckoterminal.com/api/v2/networks/solana/tokens/" + ca + "/pools?page=1", 1500),
    getJson("https://lite-api.jup.ag/tokens/v2/search?query=" + encodeURIComponent(ca), 1500)
  ]);

  const pair = pickPair(dex, ca);
  const hit = pickJup(jup, ca);
  const base = (pair && pair.baseToken) || {};
  const info = (pair && pair.info) || {};
  const changeRaw = pair && pair.priceChange ? Number(pair.priceChange.h24) : NaN;
  const jupChange = hit && hit.stats24h ? Number(hit.stats24h.priceChange) : NaN;
  const change = Number.isFinite(changeRaw) ? changeRaw : (Number.isFinite(jupChange) ? jupChange : 0);
  const marketCap = Number((pair && (pair.marketCap || pair.fdv)) || (hit && hit.mcap) || 0);
  const pool = pools && pools.data && pools.data[0] && pools.data[0].attributes
    ? pools.data[0].attributes.address
    : "";
  let series = [];
  if (pool) {
    const ohlcv = await getJson(
      "https://api.geckoterminal.com/api/v2/networks/solana/pools/" + pool + "/ohlcv/hour?aggregate=1&limit=36&currency=usd",
      1200
    );
    const list = ohlcv && ohlcv.data && ohlcv.data.attributes && ohlcv.data.attributes.ohlcv_list;
    if (Array.isArray(list) && list.length > 2) {
      series = list.map((row) => Number(row[4])).filter((n) => n > 0).reverse();
    }
  }
  if (series.length < 3) series = fallbackSeries(ca, change);

  return {
    symbol: clean(String(base.symbol || (hit && hit.symbol) || "TOKEN").replace(/^\$+/, ""), 16),
    name: clean(base.name || (hit && hit.name) || "Token", 28),
    marketCap: marketCap > 0 ? marketCap : 0,
    change,
    hasChange: Number.isFinite(changeRaw) || Number.isFinite(jupChange),
    image: (info.imageUrl || (hit && (hit.icon || hit.logoURI)) || ""),
    series
  };
}

function pickPair(dex, ca) {
  const pairs = (dex && dex.pairs) || [];
  let best = null;
  let bestLiq = -1;
  for (const pair of pairs) {
    const base = pair.baseToken || {};
    if (base.address && base.address !== ca) continue;
    const liq = Number((pair.liquidity || {}).usd || 0);
    if (liq > bestLiq) {
      best = pair;
      bestLiq = liq;
    }
  }
  return best || pairs[0] || null;
}

function pickJup(data, ca) {
  const list = Array.isArray(data) ? data : [];
  return list.find((t) => t && t.id === ca) || null;
}

function fallbackSeries(ca, change) {
  let h = 2166136261;
  const pts = [];
  const drift = Math.max(-0.65, Math.min(0.65, (Number(change) || 0) / 80));
  for (let i = 0; i < 32; i++) {
    h ^= ca.charCodeAt(i % Math.max(1, ca.length));
    h = Math.imul(h, 16777619) >>> 0;
    const n = (h % 1000) / 1000;
    pts.push(0.35 + n * 0.3 + (i / 31) * drift);
  }
  return pts;
}

function clean(value, max) {
  const out = String(value || "").replace(/[\u0000-\u001f]/g, "").trim();
  return out.length > max ? out.slice(0, max - 1) + "..." : out;
}

async function getJson(url, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, {
      headers: { accept: "application/json", "user-agent": "PumpOG/1.0" },
      signal: ctrl.signal
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function loadLogo(url) {
  const stripped = String(url).replace(/^https?:\/\//i, "");
  const proxied = "https://images.weserv.nl/?url=" + encodeURIComponent(stripped) + "&w=512&h=512&fit=cover&output=png&n=-1";
  for (const src of [proxied, url]) {
    const bmp = await fetchPng(src, 2800);
    if (bmp) return bmp;
  }
  return null;
}

async function fetchPng(url, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, {
      headers: { accept: "image/png,image/*;q=0.8", "user-agent": "PumpOG/1.0" },
      signal: ctrl.signal
    });
    if (!res.ok) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes[0] !== 137 || bytes[1] !== 80) return null;
    return decodePng(bytes);
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function drawCard(token, logo) {
  const src = baseImage();
  const c = canvas(src.width, src.height);
  src.data.copy(c.data);

  const symbol = token.symbol || "TOKEN";
  const headline = "$" + symbol + "'s Dev is live";
  let symScale = 0.72;
  let symW = measure(font("bold"), headline, symScale);
  while (symW > 600 && symScale > 0.34) {
    symScale -= 0.02;
    symW = measure(font("bold"), headline, symScale);
  }
  drawText(c, font("bold"), headline, 70, 136, symScale, WHITE);
  drawText(c, font("reg"), token.name || symbol, 67, 228, 0.9, NAME);

  const mc = fmtMc(token.marketCap);
  drawText(c, font("reg"), "MC", 67, 328, 0.46, MUTED);
  const mcW = drawText(c, font("bold"), mc, 118, 300, 0.56, WHITE);
  if (token.hasChange) {
    const up = token.change >= 0;
    const col = up ? GREEN : RED;
    const px = 132 + mcW;
    drawTriangle(c, px, 324, up, col);
    const pct = fmtPct(token.change);
    const pw = drawText(c, font("bold"), pct, px + 20, 308, 0.3, col);
    drawText(c, font("reg"), "24h", px + 28 + pw, 318, 0.42, MUTED);
  }

  drawChart(c, token.series, 65, 385, 530, 88, token.change >= 0 ? GREEN : RED);

  const imgX = 692;
  const imgY = 102;
  const imgS = 430;
  if (logo) drawImageCoverRounded(c, logo, imgX, imgY, imgS, imgS, 30);
  else drawInitial(c, symbol, imgX, imgY, imgS);
  const stamp = asOf();
  drawText(c, font("reg"), stamp, imgX + imgS - measure(font("reg"), stamp, 0.4), imgY + imgS + 16, 0.4, MUTED);

  return encodePng(c);
}

function baseImage() {
  if (!baseImage.cached) baseImage.cached = decodePng(readBundledAsset("base.png"));
  return baseImage.cached;
}

function drawPumpMark(c, x, y) {
  roundRect(c, x, y + 6, 30, 16, 8, [134, 247, 181, 255]);
  roundRect(c, x + 14, y + 6, 16, 16, 8, [244, 247, 245, 255]);
}

function drawBuy(c, x, y) {
  roundRect(c, x, y, 156, 58, 29, GREEN);
  drawText(c, font("bold"), "BUY", x + 28, y + 12, 0.4, [7, 28, 16, 255]);
  const cx = x + 118;
  const cy = y + 29;
  disc(c, cx, cy, 15, [7, 28, 16, 255]);
  const arrow = [255, 255, 255, 255];
  line(c, cx - 5, cy, cx + 4, cy, arrow, 2);
  line(c, cx + 1, cy - 4, cx + 5, cy, arrow, 2);
  line(c, cx + 1, cy + 4, cx + 5, cy, arrow, 2);
}

function drawInitial(c, symbol, x, y, size) {
  roundRect(c, x, y, size, size, 28, [16, 22, 18, 255]);
  const label = String(symbol || "?").slice(0, 2);
  const scale = label.length > 1 ? 1.1 : 1.3;
  const w = measure(font("bold"), label, scale);
  drawText(c, font("bold"), label, x + (size - w) / 2, y + size / 2 - 40, scale, GREEN);
}

function drawChart(c, series, x, y, w, h, color) {
  const vals = (series || []).filter((n) => Number.isFinite(n));
  if (vals.length < 2) return;
  let min = Math.min.apply(null, vals);
  let max = Math.max.apply(null, vals);
  if (max === min) {
    max += 1;
    min -= 1;
  }
  const pad = (max - min) * 0.12;
  min -= pad;
  max += pad;
  const pts = vals.map((v, i) => {
    const px = x + (i / (vals.length - 1)) * w;
    const py = y + h - ((v - min) / (max - min)) * h;
    return [px, py];
  });
  const glow = [color[0], color[1], color[2], 50];
  for (let i = 0; i < pts.length - 1; i++) {
    line(c, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], glow, 5);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    line(c, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], color, 3.2);
  }
}

function drawGrid(c) {
  const col = [255, 255, 255, 14];
  for (let x = 0; x < W; x += 48) vline(c, x, 0, H, col);
  for (let y = 0; y < H; y += 48) hline(c, 0, W, y, col);
}

function drawTriangle(c, x, y, up, color) {
  if (up) {
    tri(c, x + 7, y, x, y + 12, x + 14, y + 12, color);
  } else {
    tri(c, x, y, x + 14, y, x + 7, y + 12, color);
  }
}

function asOf() {
  const d = new Date();
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return "as of " + months[d.getUTCMonth()] + " " + d.getUTCDate() + ", " + hh + ":" + mm + " UTC";
}

function fmtMc(n) {
  n = Number(n) || 0;
  if (n >= 1e9) return "$" + trimNum(n / 1e9, 2) + "B";
  if (n >= 1e6) return "$" + trimNum(n / 1e6, 1) + "M";
  if (n >= 1e3) return "$" + trimNum(n / 1e3, n >= 100000 ? 0 : 1) + "K";
  if (n > 0) return "$" + trimNum(n, 2);
  return "$0";
}

function trimNum(n, digits) {
  return n.toFixed(digits).replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
}

function fmtPct(n) {
  const sign = n >= 0 ? "+" : "-";
  const v = Math.abs(Number(n) || 0);
  const body = v >= 100 ? Math.round(v).toLocaleString("en-US") : v.toFixed(2);
  return sign + body + "%";
}

function font(kind) {
  if (!FONTS) FONTS = { bold: loadFont("font-bold"), reg: loadFont("font-reg") };
  return FONTS[kind];
}

function assetPath(name) {
  const candidates = [];
  if (typeof __dirname !== "undefined") {
    candidates.push(path.join(__dirname, name));
  }
  if (typeof process !== "undefined" && typeof process.cwd === "function") {
    candidates.push(path.join(process.cwd(), "api", name));
    candidates.push(path.join(process.cwd(), name));
  }
  for (let i = 0; i < candidates.length; i++) {
    try {
      if (fs.existsSync(candidates[i])) return candidates[i];
    } catch (e) {}
  }
  return name;
}

function loadFont(name) {
  const png = decodePng(readBundledAsset(name + ".png"));
  let json = readBundledAsset(name + ".json", "utf8");
  if (json.charCodeAt(0) === 0xfeff) json = json.slice(1);
  const meta = JSON.parse(json);
  const glyphs = {};
  const list = Array.isArray(meta.glyphs) ? meta.glyphs : [];
  for (const g of list) glyphs[String.fromCharCode(g.c)] = g;
  return { image: png, cell: meta.cell, glyphs };
}

function measure(font, text, scale) {
  let w = 0;
  const s = String(text || "");
  for (let i = 0; i < s.length; i++) {
    const g = font.glyphs[s[i]] || font.glyphs["?"];
    w += g ? g.adv * scale : font.cell * scale * 0.3;
  }
  return w;
}

function drawText(fontCanvas, font, text, x, y, scale, color) {
  let cx = x;
  const s = String(text || "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const g = font.glyphs[ch] || font.glyphs["?"];
    if (!g) {
      cx += 10 * scale;
      continue;
    }
    blit(fontCanvas, font.image, g.x, g.y, font.cell, font.cell, cx - 4 * scale, y - 4 * scale, scale, color);
    cx += g.adv * scale;
  }
  return cx - x;
}

function canvas(w, h) {
  return { width: w, height: h, data: Buffer.alloc(w * h * 4) };
}

function fill(c, color) {
  const d = c.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = color[0];
    d[i + 1] = color[1];
    d[i + 2] = color[2];
    d[i + 3] = 255;
  }
}

function blend(c, x, y, r, g, b, a) {
  if (a <= 0 || x < 0 || y < 0 || x >= c.width || y >= c.height) return;
  const i = (y * c.width + x) * 4;
  const aa = a / 255;
  const d = c.data;
  d[i] = r * aa + d[i] * (1 - aa);
  d[i + 1] = g * aa + d[i + 1] * (1 - aa);
  d[i + 2] = b * aa + d[i + 2] * (1 - aa);
  d[i + 3] = 255;
}

function put(c, x, y, color) {
  blend(c, x | 0, y | 0, color[0], color[1], color[2], color[3] == null ? 255 : color[3]);
}

function fillRect(c, x, y, w, h, color) {
  const x0 = Math.max(0, x | 0);
  const y0 = Math.max(0, y | 0);
  const x1 = Math.min(c.width, (x + w) | 0);
  const y1 = Math.min(c.height, (y + h) | 0);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) put(c, xx, yy, color);
  }
}

function roundRect(c, x, y, w, h, r, color) {
  r = Math.min(r, w / 2, h / 2);
  for (let yy = 0; yy < h; yy++) {
    for (let xx = 0; xx < w; xx++) {
      if (insideRound(xx, yy, w, h, r)) put(c, x + xx, y + yy, color);
    }
  }
}

function insideRound(x, y, w, h, r) {
  if (x >= r && x < w - r) return y >= 0 && y < h;
  if (y >= r && y < h - r) return x >= 0 && x < w;
  const cx = x < r ? r : w - r;
  const cy = y < r ? r : h - r;
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

function disc(c, cx, cy, r, color) {
  const r2 = r * r;
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r2) put(c, cx + x, cy + y, color);
    }
  }
}

function blob(c, cx, cy, radius, r, g, b, strength) {
  const rad = radius | 0;
  for (let y = -rad; y <= rad; y++) {
    for (let x = -rad; x <= rad; x++) {
      const d = Math.hypot(x, y) / radius;
      if (d >= 1) continue;
      const a = Math.pow(1 - d, 2) * strength * 255;
      blend(c, (cx + x) | 0, (cy + y) | 0, r, g, b, a);
    }
  }
}

function hline(c, x0, x1, y, color) {
  for (let x = x0; x < x1; x++) put(c, x, y, color);
}

function vline(c, x, y0, y1, color) {
  for (let y = y0; y < y1; y++) put(c, x, y, color);
}

function vlineAlpha(c, x, y0, y1, r, g, b, alpha) {
  const a = Math.max(0, Math.min(255, alpha * 255));
  for (let y = y0; y < y1; y++) blend(c, x, y, r, g, b, a);
}

function line(c, x0, y0, x1, y1, color, width) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(1, Math.hypot(dx, dy) | 0);
  const rad = Math.max(1, width / 2);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    disc(c, x0 + dx * t, y0 + dy * t, rad, color);
  }
}

function tri(c, x0, y0, x1, y1, x2, y2, color) {
  const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
  const maxX = Math.min(c.width - 1, Math.ceil(Math.max(x0, x1, x2)));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
  const maxY = Math.min(c.height - 1, Math.ceil(Math.max(y0, y1, y2)));
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (bary(x, y, x0, y0, x1, y1, x2, y2)) put(c, x, y, color);
    }
  }
}

function bary(px, py, x0, y0, x1, y1, x2, y2) {
  const d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  if (!d) return false;
  const a = ((y1 - y2) * (px - x2) + (x2 - x1) * (py - y2)) / d;
  const b = ((y2 - y0) * (px - x2) + (x0 - x2) * (py - y2)) / d;
  const c = 1 - a - b;
  return a >= 0 && b >= 0 && c >= 0;
}

function blit(dst, src, sx, sy, sw, sh, dx, dy, scale, color) {
  const dw = Math.max(1, sw * scale);
  const dh = Math.max(1, sh * scale);
  for (let y = 0; y < dh; y++) {
    const py = Math.min(src.height - 1, sy + (y / scale) | 0);
    for (let x = 0; x < dw; x++) {
      const px = Math.min(src.width - 1, sx + (x / scale) | 0);
      if (px < 0 || py < 0) continue;
      const si = (py * src.width + px) * 4;
      const a = src.data[si + 3];
      if (a < 8) continue;
      blend(dst, (dx + x) | 0, (dy + y) | 0, color[0], color[1], color[2], a * (color[3] / 255));
    }
  }
}

function drawImageCoverRounded(dst, src, dx, dy, dw, dh, radius) {
  const scale = Math.max(dw / src.width, dh / src.height);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (src.width - sw) / 2;
  const sy = (src.height - sh) / 2;
  for (let y = 0; y < dh; y++) {
    if (!rowVisible(y, dh, radius) && y > radius && y < dh - radius) {
      // full row
    }
    for (let x = 0; x < dw; x++) {
      if (!insideRound(x + 0.5, y + 0.5, dw, dh, radius)) continue;
      const px = Math.min(src.width - 1, Math.max(0, (sx + x / scale) | 0));
      const py = Math.min(src.height - 1, Math.max(0, (sy + y / scale) | 0));
      const si = (py * src.width + px) * 4;
      blend(dst, dx + x, dy + y, src.data[si], src.data[si + 1], src.data[si + 2], src.data[si + 3]);
    }
  }
}

function rowVisible() { return true; }

function encodePng(c) {
  const raw = Buffer.alloc((c.width * 4 + 1) * c.height);
  for (let y = 0; y < c.height; y++) {
    const row = y * (c.width * 4 + 1);
    raw[row] = 0;
    c.data.copy(raw, row + 1, y * c.width * 4, (y + 1) * c.width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(c.width, 0);
  ihdr.writeUInt32BE(c.height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const idat = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])) >>> 0, 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function decodePng(bytes) {
  const buf = Buffer.from(bytes);
  let pos = 8;
  let width = 0;
  let height = 0;
  let colorType = 6;
  const idat = [];
  while (pos + 8 <= buf.length) {
    const length = buf.readUInt32BE(pos);
    pos += 4;
    const type = buf.toString("ascii", pos, pos + 4);
    pos += 4;
    const data = buf.subarray(pos, pos + length);
    pos += length + 4;
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      colorType = data[9];
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") break;
  }
  const inflated = zlib.inflateSync(Buffer.concat(idat));
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const out = Buffer.alloc(width * height * 4);
  let prev = Buffer.alloc(stride);
  let offset = 0;
  for (let y = 0; y < height; y++) {
    const filter = inflated[offset];
    const row = Buffer.from(inflated.subarray(offset + 1, offset + 1 + stride));
    offset += stride + 1;
    unfilter(filter, row, prev, bpp);
    for (let x = 0; x < width; x++) {
      const si = x * bpp;
      const di = (y * width + x) * 4;
      out[di] = row[si];
      out[di + 1] = row[si + 1];
      out[di + 2] = row[si + 2];
      out[di + 3] = bpp === 4 ? row[si + 3] : 255;
    }
    prev = row;
  }
  return { width, height, data: out };
}

function unfilter(filter, row, prev, bpp) {
  for (let i = 0; i < row.length; i++) {
    const left = i >= bpp ? row[i - bpp] : 0;
    const up = prev[i] || 0;
    const ul = i >= bpp ? prev[i - bpp] : 0;
    if (filter === 1) row[i] = (row[i] + left) & 255;
    else if (filter === 2) row[i] = (row[i] + up) & 255;
    else if (filter === 3) row[i] = (row[i] + ((left + up) >> 1)) & 255;
    else if (filter === 4) row[i] = (row[i] + paeth(left, up, ul)) & 255;
  }
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

module.exports.setAssetProvider = function (fn) {
  assetProvider = fn;
};
module.exports.renderCard = renderCard;
