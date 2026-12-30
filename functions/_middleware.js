import { BOT_UA_RE, CA_PATH } from "./_shared/bot.js";

export async function onRequest(context) {
  const { request, env, next } = context;
  const ua = request.headers.get("user-agent") || "";
  const path = new URL(request.url).pathname;
  const m = path.match(CA_PATH);
  if (m && BOT_UA_RE.test(ua)) {
    const pump = String(env.PUMP_FUN_ORIGIN || "https://pump.fun").replace(/\/$/, "");
    return Response.redirect(`${pump}/coin/${encodeURIComponent(m[1])}`, 302);
  }
  return next();
}