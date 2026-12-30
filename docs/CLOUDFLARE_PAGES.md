# Deploy on Cloudflare Pages (`*.pages.dev`)

## What works here (same as Vercel build)

- `/`, `/coin/<mint>`, `/<mint>` — stamped `index.html`, Phase 1 bot → pump.fun (302)
- `/api/og?ca=<mint>` — dynamic OG PNG (assets loaded from `/api/*.png` + fonts)
- Static: `css/`, `js/`, `img/`, `audio/`, `video/`, `og.png`, favicons

## You add manually

- `loader.js` and `frame.html` at the **project root** (referenced from `index.html`)

## Deploy

1. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Upload assets** (or connect Git).
2. **Production branch / folder**: upload this entire directory (root = `index.html` + `functions/` + `api/` assets).
3. **Unzip layout**: `index.html` must be at the **project root** — not only inside a folder like `website-pumpdeck-2026/index.html`. If `/` shows a blank page or “Dev is live” with no UI, the upload path is wrong or an old `_redirects` was rewriting `/index.html` to `/api/page`.
4. **Build command**: leave empty (no build step), or run `node scripts/bundle-index-for-functions.mjs` after you change `index.html`.
5. **Build output directory**: `/` (project root, not `public`).
5. **Functions**: auto-detected from `/functions`.
6. Optional env var: `PUMP_FUN_ORIGIN` = `https://pump.fun`.

## Local preview (optional)

```bash
npm install -g wrangler
npx wrangler pages dev . --compatibility-flags=nodejs_compat
```

## Verify

```bash
curl -sI -A "Twitterbot/1.0" "https://YOUR.pages.dev/coin/MINT"
curl -sI -A "Mozilla/5.0" "https://YOUR.pages.dev/coin/MINT"
curl -sI "https://YOUR.pages.dev/api/og?ca=MINT"
```

`vercel.json` is kept for Vercel; Pages uses `functions/`, `_redirects`, `_routes.json`, `_headers`.