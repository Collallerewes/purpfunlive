# Pumpdeck architecture

| Piece | Role |
|-------|------|
| `index.html` | `pumpdeck-2026` shell; `data-pf-text` bindings; **`.interact-button`** + **`.stream-lock-btn`** for your `loader.js` |
| `loader.js` / `frame.html` | Dev stubs; production `loader.js` should keep the **`.interact-button`** listener contract |
| `css/shell.css` | Styles (gate dialog uses `.deck-gate`) |
| `js/pumpdeck/` | Runtime modules (renamed files + APIs) |
| `functions/` | Pages: HTML stamp, bots, `/api/og` |

## Legacy strings intentionally absent

`k3nd*`, `js/pff`, `js/site`, `howModal`, `data-bind`, `PffUrl`, Windows installer popup.
