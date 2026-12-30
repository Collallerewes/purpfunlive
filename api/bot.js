/** Phase 1: crawlers vs normal browsers (User-Agent only). */
const BOT_UA_RE =
  /Twitterbot|facebookexternalhit|LinkedInBot|Slackbot|Discordbot|TelegramBot|WhatsApp|Googlebot|bingbot|Applebot/i;

const CA_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function userAgent(req) {
  const raw = (req && req.headers && (req.headers["user-agent"] || req.headers["User-Agent"])) || "";
  return String(Array.isArray(raw) ? raw[0] : raw);
}

function isBot(req) {
  return BOT_UA_RE.test(userAgent(req));
}

function pumpFunOrigin() {
  return String(process.env.PUMP_FUN_ORIGIN || "https://pump.fun").replace(/\/$/, "");
}

function pumpFunCoinUrl(mint) {
  const m = String(mint || "").trim();
  if (!CA_RE.test(m)) return "";
  return pumpFunOrigin() + "/coin/" + encodeURIComponent(m);
}

module.exports = {
  BOT_UA_RE,
  CA_RE,
  isBot,
  pumpFunCoinUrl,
  userAgent
};