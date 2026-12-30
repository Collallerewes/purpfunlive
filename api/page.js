const fs = require("fs");
const path = require("path");
const { isBot, pumpFunCoinUrl } = require("./bot");

function header(req, name) {
  const raw = req.headers[name] || req.headers[name.toLowerCase()] || "";
  return String(Array.isArray(raw) ? raw[0] : raw).split(",")[0].trim();
}

function publicOrigin(req) {
  const host = header(req, "x-forwarded-host") || header(req, "host") || "localhost";
  const local = /^(localhost|127\.0\.0\.1)(:|$)/i.test(host);
  const proto = local ? header(req, "x-forwarded-proto") || "http" : "https";
  return proto + "://" + host;
}

function readIndex() {
  const candidates = [
    path.join(__dirname, "..", "index.html"),
    path.join(process.cwd(), "index.html"),
    path.join(__dirname, "index.html")
  ];
  for (let i = 0; i < candidates.length; i++) {
    try {
      return fs.readFileSync(candidates[i], "utf8");
    } catch (e) {}
  }
  return "";
}

function setContent(html, attr, key, value) {
  const a = new RegExp("(<meta[^>]+" + attr + "=\"" + key + "\"[^>]*content=\")([^\"]*)(\")", "i");
  if (a.test(html)) return html.replace(a, "$1" + value + "$3");
  const b = new RegExp("(<meta[^>]+content=\")([^\"]*)(\"[^>]*" + attr + "=\"" + key + "\")", "i");
  if (b.test(html)) return html.replace(b, "$1" + value + "$3");
  return html;
}

const CA_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function requestCa(req) {
  const raw = String((req && req.url) || "");
  const params = new URLSearchParams(raw.split("?")[1] || "");
  const fromQuery = String(params.get("ca") || params.get("token") || params.get("mint") || "").trim();
  if (CA_RE.test(fromQuery)) return fromQuery;
  const paths = [
    raw.split("?")[0],
    header(req, "x-vercel-original-url"),
    header(req, "x-invoke-path"),
    header(req, "x-matched-path"),
    header(req, "x-forwarded-uri")
  ];
  for (let i = 0; i < paths.length; i++) {
    const m = String(paths[i] || "").match(/\/(?:coin\/)?([1-9A-HJ-NP-Za-km-z]{32,44})\/?$/);
    if (m && CA_RE.test(m[1])) return m[1];
  }
  return "";
}

function publicPath(req, ca) {
  const original = header(req, "x-vercel-original-url") || header(req, "x-forwarded-uri") || "";
  const originalPath = String(original).split("?")[0];
  if (originalPath && originalPath.indexOf("/api/page") === -1 && originalPath !== "/") return originalPath;
  const urlPath = String((req && req.url) || "/").split("?")[0];
  if (urlPath && urlPath.indexOf("/api/page") === -1 && urlPath !== "/") return urlPath;
  return ca ? "/" + ca : "/";
}

function cardImage(origin, ca) {
  if (!ca) return origin + "/og.png?v=20260922i";
  return origin + "/api/og?ca=" + encodeURIComponent(ca) + "&amp;v=20261126g";
}

function stamp(html, origin, pageUrl, ca) {
  const image = cardImage(origin, ca);
  html = html.replace(/content="\/og\.png[^"]*"/g, "content=\"" + image + "\"");
  html = setContent(html, "property", "og:url", pageUrl);
  html = setContent(html, "property", "og:image", image);
  html = setContent(html, "property", "og:image:secure_url", image);
  html = setContent(html, "name", "twitter:image", image);
  html = setContent(html, "name", "twitter:image:src", image);
  if (ca) {
    html = setContent(html, "property", "og:image:width", "1200");
    html = setContent(html, "property", "og:image:height", "630");
  }
  html = html.replace(/(<link[^>]+rel="canonical"[^>]+href=")([^"]*)(")/i, "$1" + pageUrl + "$3");
  if (html.indexOf("og:image:secure_url") === -1) {
    html = html.replace(
      'property="og:image"',
      'property="og:image:secure_url" content="' + image + '"><meta property="og:image"'
    );
  }
  return html;
}

function fallback(origin, pageUrl) {
  const image = origin + "/og.png?v=20260922i";
  return `<!doctype html><html><head>
<meta charset="utf-8">
<meta name="twitter:card" content="summary_large_image">
<meta property="og:type" content="website">
<meta property="og:title" content="Dev is live">
<meta property="og:description" content="Dev is live — watch the stream and trade on Pump for Fun.">
<meta property="og:url" content="${pageUrl}">
<meta property="og:image" content="${image}">
<meta property="og:image:secure_url" content="${image}">
<meta property="og:image:width" content="2400">
<meta property="og:image:height" content="1260">
<meta property="og:image:type" content="image/png">
<meta name="twitter:title" content="Dev is live">
<meta name="twitter:description" content="Dev is live — watch the stream and trade on Pump for Fun.">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:src" content="${image}">
<link rel="canonical" href="${pageUrl}">
</head><body></body></html>`;
}

module.exports = function handler(req, res) {
  const ca = requestCa(req);
  if (ca && isBot(req)) {
    const target = pumpFunCoinUrl(ca);
    res.statusCode = 302;
    res.setHeader("Location", target);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Vary", "User-Agent");
    res.end();
    return;
  }
  const origin = publicOrigin(req);
  const pageUrl = origin + publicPath(req, ca);
  let html = readIndex();
  if (!html) html = fallback(origin, pageUrl);
  else html = stamp(html, origin, pageUrl, ca);
  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60");
  res.end(html);
};
