# Pumpdeck landing (Pages.dev)

Fresh codebase (`data-build="pumpdeck-2026"`): **`js/pumpdeck/*`**, **`css/shell.css`**, attribute hooks — same UI/features as before.

## Interact hooks (for your `loader.js`)

Keep **`interact-button`** on click targets that should open your frame (Join Live uses **`interact-button stream-lock-btn`**). Swap in your production **`loader.js`**; the repo stub listens on **`.interact-button`** and calls **`openModal()`**.

## Script chain (`index.html` only)

`mint-context.js` → `href-stamp.js` → `gate-dialog.js` → `market-panel.js` → `rail-chat.js` → `ui-sounds.js` → `live-video.js` → `shell-controls.js` → `loader.js`

## Globals

`PfDeckRoute`, `PfDeckState`, `PfDeckMarket`, `PfDeckGate`, `openModal`

## Audit

```bash
./scripts/fingerprint-check.sh
```

## Local

```bash
python3 server.py
```
