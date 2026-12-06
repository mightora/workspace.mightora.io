# Mightora Workspace
Experimental local Linux and developer workbench. No guest internet or remote compute. Browser projects are stored locally; the IDE copies project files into /tmp/mightora-ID inside Linux on demand and runs selected shell files there. This is one-way staging, not a live mount. Guest edits and deleted files do not automatically reconcile. JSON export backs up editor files only, not the machine disk.

## Build
Node 24: npm install; npm test; npm run build. Output dist. Serve at origin root with HTTPS, COOP same-origin and COEP require-corp. Existing Cloudflare Pages remains available during migration.

## GitHub Pages migration
Enable Pages under Settings → Pages → GitHub Actions. Configure workspace.mightora.io as custom domain. Verify GitHub Pages deployment and certificate before changing Cloudflare DNS from the existing Pages target to mightora.github.io. Use Cloudflare Free response header transform scoped to workspace.mightora.io. Confirm crossOriginIsolated, WebAssembly boot and offline PWA before retiring existing hosting. The default GitHub project subpath is not supported by this root-relative build.

## Limitations
Monaco with plain-text fallback, xterm.js terminal, multiple local projects, one-way Linux staging, JSON project backup, sandboxed HTML preview and offline JSON/base64/URL tools. Python, Node, C# and connector templates are source-only; their runtimes are not bundled. Debian/Xfce and live filesystem synchronization are planned. Browser acceptance tests remain outstanding. Browser storage can be evicted. Offline boot and persistence require acceptance testing. Upstream SDK MIT, kernel GPL-2.0-only: https://github.com/pithings/unkernel. Review corresponding-source obligations before public release.

## Agentic development
Start with [AGENTS.md](AGENTS.md). The [roadmap](ROADMAP.md) defines scope; [status](docs/STATUS.md) records evidence and next work; [architecture](docs/ARCHITECTURE.md), [acceptance](docs/ACCEPTANCE.md), [deployment](docs/DEPLOYMENT.md), [decisions](docs/DECISIONS.md) and [shared standards](docs/SHARED-STANDARDS.md) define constraints. Reusable continuation prompt: [HANDOFF.md](HANDOFF.md). Do not infer completed runtime features from successful CI.
