# Mightora Workspace
Experimental browser-local Linux using Unkernel. Cloudflare Pages static hosting; no guest networking or remote compute.

## Build
Node 24: `npm install`, `npm test`, `npm run build`. Pages output: `dist`. Use HTTPS and COOP/COEP headers.

## Status
Initial BusyBox shell, local data disk and PWA caching implementation; browser boot and offline persistence remain unverified. Debian/Xfce, multiple workspaces and backup are planned. No portable HTML or ZIP edition. Browser storage can be evicted. Do not store irreplaceable data. Upstream SDK MIT and kernel GPL-2.0-only: https://github.com/pithings/unkernel. Review corresponding-source obligations before public release.
