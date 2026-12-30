import { servePage } from "../_shared/page.js";

export async function onRequest(context) {
  return servePage(context);
}