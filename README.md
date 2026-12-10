# OFS Workbench

Build, check and decode Temenos Transact (T24) OFS messages in the browser.
Live at https://tools.farid-senpai.com. Everything runs client-side; passwords are never stored.

- `public/index.html` is the whole tool (HTML, CSS and JS in one file).
- Deploys to the Cloudflare Worker `farid-senpai-ofs` on every push to `main` (no build step).
- Preview locally: `python3 -m http.server 8792 --directory public`

Inspired by Peter Etelej's OFS message generator (https://ofs.etelej.com).

MIT licensed: see LICENSE.
