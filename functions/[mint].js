import { CA_RE } from "./_shared/bot.js";
import { servePage } from "./_shared/page.js";

export async function onRequest(context) {
  const mint = context.params.mint || "";
  if (!CA_RE.test(mint)) {
    return context.env.ASSETS.fetch(context.request);
  }
  return servePage(context);
}