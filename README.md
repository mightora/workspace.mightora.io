# Mightora Workspace
Experimental local Linux and developer workbench. No guest internet or remote compute. Browser projects are stored locally; the IDE copies project files into /tmp/mightora-ID inside Linux on demand and runs selected shell files there. This is one-way staging, not a live mount. Guest edits and deleted files do not automatically reconcile. JSON export backs up editor files only, not the machine disk.

## Build
Node 24: npm ci; npm test; npm run build. Output dist. Serve at origin root with HTTPS, COOP same-origin and COEP require-corp. Production is GitHub Pages through the scoped Cloudflare proxy.

## Hosting and offline use
GitHub Pages hosts workspace.mightora.io; Cloudflare supplies scoped COOP, COEP and CORP response headers. The former Cloudflare Pages project has been retired. See the deployment runbook for evidence and rollback. The default GitHub project subpath is not supported.

Select Download offline assets while connected. Each asset is checked against a SHA-256 build manifest before the new cache becomes active. A failed refresh preserves the previous complete cache. A Chromium process restart with the origin server stopped has passed in CI; browser installability, actual mobile storage pressure and other browsers remain unverified. Caches and OPFS are subject to eviction, and refresh may temporarily require space for multiple copies. Export project backups regularly. The build commit is available at /build.json.

## Limitations
Monaco with plain-text fallback, xterm.js terminal, multiple local projects, one-way Linux staging, JSON project backup, sandboxed HTML preview and offline JSON/base64/URL tools. Python, Node, C# and connector templates are source-only; their runtimes are not bundled. Debian/Xfce and live filesystem synchronization are planned. Core Chromium acceptance tests pass, including cold disconnected boot; remaining cases are tracked in ROADMAP.md. Upstream SDK MIT, kernel GPL-2.0-only: https://github.com/pithings/unkernel. Review corresponding-source obligations before public release.

## Agentic development
Start with [AGENTS.md](AGENTS.md). The [roadmap](ROADMAP.md) defines scope; [status](docs/STATUS.md) records evidence and next work; [architecture](docs/ARCHITECTURE.md), [acceptance](docs/ACCEPTANCE.md), [deployment](docs/DEPLOYMENT.md), [decisions](docs/DECISIONS.md) and [shared standards](docs/SHARED-STANDARDS.md) define constraints. Reusable continuation prompt: [HANDOFF.md](HANDOFF.md). Do not infer completed runtime features from successful CI.
