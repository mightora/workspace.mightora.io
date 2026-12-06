# Acceptance and release gates

Record each result with commit SHA, browser/version/device, test command or run URL, date and observed outcome. Use statuses planned / implemented-unverified / verified / blocked. Unit mocks are not browser evidence.

| Area | Required evidence |
|---|---|
| Build | Node 24 clean dependency install, npm test, npm run build, audit, pinned dependencies and lockfile once established |
| Browser shell | Supported Chromium first, actual Unkernel boot, uname and shell script exit/stdout/stderr, terminal typing/resize/interrupt, graceful stop/restart, clear unsupported browser state |
| Project storage | Create/switch/import/export/reload, Unicode, collision and traversal rejection, quota/error recovery, no silent data loss |
| Guest filesystem | Two-way edits verified with sample project, conflict policy, deletions/renames, backup/restore, no escaping workspace root |
| Offline PWA | HTTPS install, cache selected environment, close/reopen disconnected, execute sample, preserve files/settings, no external requests; test update/rollback, partial downloads, quota and range reads |
| Languages | Real interpreter/compiler version and nontrivial sample, dependencies available offline, success/failure exit status, no misleading template-only labels |
| Preview/bridge | Multi-file preview, scripts isolated, no host storage/network leak, guest loopback only, no public ports; adversarial cases |
| Full desktop/IDE | Boot image, display/input, launch full IDE, open/save project both ways, terminal/Git/tasks/debug, extension compatibility, offline restart; measure resource use |
| UI | Shared branding/full footer, valid badges above footer, mobile/desktop layout, sticky nav/hash links, keyboard and focus, accessible status/errors |
| Supply chain | CodeQL, dependency scan, pinned images/assets, provenance, checksums, third-party notices, licence and corresponding source review |
| Deploy | Successful workflow for intended commit, live hostname routes to correct origin, TLS and COOP/COEP/CORP verified, browser crossOriginIsolated, smoke tests and rollback plan |

Run browser tests on actual supported versions; test Firefox/Safari/iOS where possible and document unsupported combinations rather than claiming universal support. Add automated Playwright coverage for core paths and disconnected restart. Never mark a feature verified solely on screenshots, static inspection or a passing build.
