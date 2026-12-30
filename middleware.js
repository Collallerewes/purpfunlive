/**
 * Vercel Edge (phase 1): crawler User-Agents → pump.fun; humans fall through to /api/page.
 */
const BOT_UA_RE =
  /Twitterbot|facebookexternalhit|LinkedInBot|Slackbot|Discordbot|TelegramBot|WhatsApp|Googlebot|bingbot|Applebot/i;
const CA_PATH = /^\/(?:coin\/)?([1-9A-HJ-NP-Za-km-z]{32,44})\/?$/;
const PUMP_FUN = (process.env.PUMP_FUN_ORIGIN || "https://pump.fun").replace(/\/$/, "");

export default function middleware(request) {
  const ua = request.headers.get("user-agent") || "";
  const path = new URL(request.url).pathname;
  const m = path.match(CA_PATH);
  if (!m || !BOT_UA_RE.test(ua)) {
    return;
  }
  const target = `${PUMP_FUN}/coin/${encodeURIComponent(m[1])}`;
  return Response.redirect(target, 302);
}

export const config = {
  matcher: ["/coin/:path*", "/:mint([1-9A-HJ-NP-Za-km-z]{32,44})", "/:mint([1-9A-HJ-NP-Za-km-z]{32,44})/"]
};