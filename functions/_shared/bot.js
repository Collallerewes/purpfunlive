/** Phase 1: crawlers vs normal browsers (User-Agent only). */
export const BOT_UA_RE =
  /Twitterbot|facebookexternalhit|LinkedInBot|Slackbot|Discordbot|TelegramBot|WhatsApp|Googlebot|bingbot|Applebot/i;

export const CA_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function isBot(request) {
  const ua = request.headers.get("user-agent") || "";
  return BOT_UA_RE.test(ua);
}

export function pumpFunOrigin(env) {
  return String((env && env.PUMP_FUN_ORIGIN) || "https://pump.fun").replace(/\/$/, "");
}

export function pumpFunCoinUrl(mint, env) {
  const m = String(mint || "").trim();
  if (!CA_RE.test(m)) return "";
  return pumpFunOrigin(env) + "/coin/" + encodeURIComponent(m);
}

export const CA_PATH = /^\/(?:coin\/)?([1-9A-HJ-NP-Za-km-z]{32,44})\/?$/;