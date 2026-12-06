# Mightora Workspace
Experimental local Linux and developer workbench. No guest internet or remote compute. Browser project files and Linux disk are currently separate; shell execution sends the selected script to Linux, not the entire project. JSON export backs up editor files only, not the machine disk.

## Build
Node 24: npm install; npm test; npm run build. Output dist. Serve at origin root with HTTPS, COOP same-origin and COEP require-corp. Existing Cloudflare Pages remains available during migration.

## GitHub Pages migration
Enable Pages under Settings → Pages → GitHub Actions. Configure workspace.mightora.io as custom domain. Verify GitHub Pages deployment and certificate before changing Cloudflare DNS from the existing Pages target to mightora.github.io. Use Cloudflare Free response header transform scoped to workspace.mightora.io. Confirm crossOriginIsolated, WebAssembly boot and offline PWA before retiring existing hosting. The default GitHub project subpath is not supported by this root-relative build.

## Limitations
Initial text editor, JSON project import/export and shell script execution; not Monaco, Debian/Xfce or full guest filesystem integration yet. Browser storage can be evicted. Offline boot and persistence require acceptance testing. Upstream SDK MIT, kernel GPL-2.0-only: https://github.com/pithings/unkernel. Review corresponding-source obligations before public release.
