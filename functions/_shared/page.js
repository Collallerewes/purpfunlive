import { CA_RE, isBot, pumpFunCoinUrl } from "./bot.js";
import { INDEX_HTML } from "./index-bundled.js";

function publicOrigin(request) {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || url.host;
  const proto = url.protocol.replace(":", "") || "https";
  const local = /^(localhost|127\.0\.0\.1)(:|$)/i.test(host);
  return (local ? proto : "https") + "://" + host;
}

function setContent(html, attr, key, value) {
  const a = new RegExp(
    `(<meta[^>]+${attr}="${key}"[^>]*content=")([^"]*)(")`,
    "i"
  );
  if (a.test(html)) return html.replace(a, `$1${value}$3`);
  const b = new RegExp(
    `(<meta[^>]+content=")([^"]*)("[^>]*${attr}="${key}")`,
    "i"
  );
  if (b.test(html)) return html.replace(b, `$1${value}$3`);
  return html;
}

function requestCa(request, params) {
  if (params && params.mint && CA_RE.test(params.mint)) return params.mint;
  const url = new URL(request.url);
  const fromQuery = String(
    url.searchParams.get("ca") || url.searchParams.get("token") || url.searchParams.get("mint") || ""
  ).trim();
  if (CA_RE.test(fromQuery)) return fromQuery;
  const path = url.pathname;
  const m = path.match(/\/(?:coin\/)?([1-9A-HJ-NP-Za-km-z]{32,44})\/?$/);
  if (m && CA_RE.test(m[1])) return m[1];
  return "";
}

function publicPath(request, ca) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path && path !== "/" && path.indexOf("/api/page") === -1) return path;
  return ca ? "/" + ca : "/";
}

function cardImage(origin, ca) {
  if (!ca) return origin + "/og.png?v=20260922i";
  return origin + "/api/og?ca=" + encodeURIComponent(ca) + "&amp;v=20261126g";
}

function stamp(html, origin, pageUrl, ca) {
  const image = cardImage(origin, ca);
  html = html.replace(/content="\/og\.png[^"]*"/g, 'content="' + image + '"');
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

function hasLandingMarkup(html) {
  return html && html.includes('data-build="pumpdeck-2026"');
}

async function loadIndexHtml(env, request) {
  const assetReq = new Request(new URL("/index.html", request.url), {
    method: "GET",
    headers: { Accept: "text/html" }
  });
  const indexRes = await env.ASSETS.fetch(assetReq);
  if (indexRes.ok) {
    const text = await indexRes.text();
    if (hasLandingMarkup(text)) return text;
  }
  if (hasLandingMarkup(INDEX_HTML)) return INDEX_HTML;
  return "";
}

export async function servePage(context) {
  const { request, env, params } = context;
  const ca = requestCa(request, params);
  if (ca && isBot(request)) {
    const target = pumpFunCoinUrl(ca, env);
    return new Response(null, {
      status: 302,
      headers: {
        Location: target,
        "Cache-Control": "no-store",
        Vary: "User-Agent"
      }
    });
  }
  const origin = publicOrigin(request);
  const pageUrl = origin + publicPath(request, ca);
  let html = await loadIndexHtml(env, request);
  if (!html) {
    return new Response(
      "Deploy error: index.html is missing from the Pages root. Upload the zip so index.html sits next to functions/, not inside a subfolder.",
      { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } }
    );
  }
  html = stamp(html, origin, pageUrl, ca);
  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=60"
    }
  });
}