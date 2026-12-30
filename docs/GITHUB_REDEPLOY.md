# Fix failed Pages build (Unexpected "^")

Cloudflare is still building commit **07699f6** until you upload a **new** commit.

Replace these files in GitHub (or upload the new zip):

- `functions/_shared/page.js` (fixed regex)
- `wrangler.toml` (`pages_build_output_dir = "./"`)

Then trigger **Retry deployment** in Cloudflare Pages.

The build log must show a **new** commit SHA, not `07699f6`.