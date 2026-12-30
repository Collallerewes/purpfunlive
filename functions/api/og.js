import * as ogNs from "../../api/og.js";

const ASSET_FILES = ["base.png", "font-bold.png", "font-bold.json", "font-reg.png", "font-reg.json"];
let assetsReady = false;

function ogHandler() {
  return ogNs.default || ogNs;
}

async function bindAssets(env, request) {
  if (assetsReady) return;
  const blobs = new Map();
  for (const name of ASSET_FILES) {
    const res = await env.ASSETS.fetch(new URL("/api/" + name, request.url));
    if (!res.ok) throw new Error("Missing asset /api/" + name);
    blobs.set(name, Buffer.from(await res.arrayBuffer()));
  }
  const setProvider = ogNs.setAssetProvider;
  if (typeof setProvider !== "function") throw new Error("og.setAssetProvider missing");
  setProvider((name, encoding) => {
    const buf = blobs.get(name);
    if (!buf) return null;
    return encoding ? buf.toString(encoding) : buf;
  });
  assetsReady = true;
}

function runOgHandler(request) {
  const og = ogHandler();
  return new Promise((resolve, reject) => {
    const req = { url: request.url };
    const headers = {};
    let status = 200;
    const res = {
      set statusCode(code) {
        status = code;
      },
      get statusCode() {
        return status;
      },
      setHeader(key, value) {
        headers[key] = value;
      },
      end(body) {
        resolve(
          new Response(body, {
            status,
            headers
          })
        );
      }
    };
    Promise.resolve(og(req, res)).catch(reject);
  });
}

async function staticOgFallback(env, request) {
  const res = await env.ASSETS.fetch(new URL("/og.png", request.url));
  if (!res.ok) return new Response("OG error", { status: 500 });
  const body = await res.arrayBuffer();
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=60",
      "Access-Control-Allow-Origin": "*"
    }
  });
}

export async function onRequest(context) {
  try {
    await bindAssets(context.env, context.request);
    return await runOgHandler(context.request);
  } catch (err) {
    console.error("og:", err && err.message ? err.message : err);
    return staticOgFallback(context.env, context.request);
  }
}