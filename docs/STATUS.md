# Development status — 2026-12-06

## Latest session

### Approved DNS migration — 2026-12-06 08:01 UTC
Owner approved temporary interruption to provision GitHub Pages TLS. Changed only `workspace.mightora.io` CNAME from `workspace-mightora-io.pages.dev` (proxied, automatic TTL) to `mightora.github.io` (DNS-only, TTL 300). Cloudflare read-back confirmed. No applicable CAA records at apex or Workspace hostname found. Re-ran [origin probe 47625332921](https://github.com/mightora/workspace.mightora.io/actions/runs/47625332921); at 08:00:50 UTC normal DNS and direct GitHub origin both failed strict HTTPS with curl (60), certificate subject alternative name mismatch. DNS migration is applied, not a completed production cutover. Do not bypass certificate validation. Old Cloudflare Pages project and scoped isolation transform retained; no other DNS, TLS or security settings modified. Next: check GitHub Pages Settings for successful DNS validation and certificate issuance, rerun strict HTTPS origin probe, then enable proxy and verify live HTTPS, isolation headers and browser boot before deleting the old Pages project. Rollback if needed: CNAME `workspace-mightora-io.pages.dev`, proxied, automatic TTL. Until proxy restoration, isolation headers may be absent and Linux boot must not be treated as verified.

### Production retirement check — 2026-12-06
Owner requested removal of the old Cloudflare deployment. Cloudflare API confirms no Workspace Worker script, route or Worker domain; old project is Cloudflare Pages `workspace-mightora-io`, with custom domain `workspace.mightora.io` and proxied CNAME to `workspace-mightora-io.pages.dev`. Main commit `12539458a287b85c62b036d3b8d221edb57e8a1f` CI [47623910977](https://github.com/mightora/workspace.mightora.io/actions/runs/47623910977) and Pages [47623911005](https://github.com/mightora/workspace.mightora.io/actions/runs/47623911005) both passed. Read-only origin probe on `ops/pages-origin-verification` commit `a79c8cc4fb18f83ffd0914e0965b9739b6593617`, [run 47625332921](https://github.com/mightora/workspace.mightora.io/actions/runs/47625332921): normal production HTTPS 200 and all three isolation headers; GitHub project URL redirects to http://workspace.mightora.io/; strict direct GitHub origin TLS fails curl (60), certificate SAN does not match workspace.mightora.io. No DNS changes, no deletion, no TLS weakening. Next: arrange certificate provisioning via GitHub Pages custom-domain DNS validation (may require temporary DNS-only cutover and service interruption), re-run origin checks, restore proxy and verify headers/browser before deleting old Pages project. Do not remove the active origin prematurely.

PR #1 merged into main at `16e7dfb439b451533de397b15741e4149e9d325d` after final branch [CI 47623756677](https://github.com/mightora/workspace.mightora.io/actions/runs/47623756677) passed both build and browser jobs. End-of-session implementation reference is that merge commit; this checkpoint is a subsequent documentation-only commit. Merged-main [CI 47623842361](https://github.com/mightora/workspace.mightora.io/actions/runs/47623842361) and [GitHub Pages 47623842336](https://github.com/mightora/workspace.mightora.io/actions/runs/47623842336) were in progress at last observation; verify actual conclusions, then live-domain routing separately. No production DNS changes.

Started from main `fbd64e21eae76cb1b2643df1401e8c9ec332302a`. Initial CI [47622706899](https://github.com/mightora/workspace.mightora.io/actions/runs/47622706899) and Pages [47622706892](https://github.com/mightora/workspace.mightora.io/actions/runs/47622706892) passed; browser behavior was unverified.

Work on [PR #1](https://github.com/mightora/workspace.mightora.io/pull/1), branch `roadmap/browser-acceptance`. Last code/test commit with complete passing evidence: `1e03461459d725c3a3c5072dd0cec6912a7f2f54`. Latest pipeline implementation commit before this checkpoint: `d0473bd0343b1b42c50ce1b53f73808fec8ea77d`; recheck its CI and final branch/main head (this documentation commit follows it).

- Implemented real shell readiness probe and guarded terminal input/shutdown; no new guest runtime or networking.
- Implemented cached single byte-range fallback (206/416), four unit tests, module service worker.
- Added real Chromium browser smoke harness with local isolation-enabled static test server, CI browser job, and Pages release dependency on reusable CI. Pages gate itself is implemented-unverified until a Pages run executes it.
- First browser run [47623345226](https://github.com/mightora/workspace.mightora.io/actions/runs/47623345226) failed before running tests because ubuntu-latest resolved to Ubuntu 26.04, unsupported by Playwright 1.56.1. Pin browser runner to ubuntu-24.04; ordinary build passed.
- [CI 47623501792](https://github.com/mightora/workspace.mightora.io/actions/runs/47623501792) passed Node 24.22.3 install, 11/11 tests (including four range tests), build and production dependency audit (0 reported vulnerabilities); Chromium 141.0.7390.37 on Ubuntu 24.04 passed real Linux uname, stdin/stdout/stderr and exit status, interactive terminal, project staging, graceful stop, OPFS reload, offline cached 206 exact bytes, disconnected page reopen/boot/persistence and no external HTTP requests observed by the Playwright context. No claim of entire browser process cold restart, zero all-browser traffic, installability, cross-browser or production acceptance.
- Production Cloudflare API rechecked: workspace.mightora.io CNAME workspace-mightora-io.pages.dev, proxied; scoped response transform enabled (COOP same-origin, COEP require-corp, CORP same-origin). GitHub Pages hostname/TLS origin and live HTTP/browser not established; do not cut over or retire Cloudflare Pages until verified. No DNS or infrastructure changed. Local shell git clone failed DNS resolution for github.com; CI supplied actual browser testing.
- Licence/source obligations for existing runtime, lockfile, CodeQL, badges and provenance still open; no new third-party assets added to runtime. Existing OPFS and project schema untouched. Browser guest internet remains off.

| Item | State |
|---|---|
| Static build/CI and Pages pipeline | Prior main deployment verified; new Pages gate pending execution |
| Shared UI, full central footer, local assets | Implemented; visual/offline asset completeness pending |
| Unkernel BusyBox boot, disk, xterm terminal | Verified on local CI Chromium for tested flows; resize/interrupt, unsupported browsers, production pending |
| Monaco, multiple projects, import/export, templates | Monaco visible and default shell project executes in CI; project switching/import/backup not fully browser-tested |
| Guest file staging | One-way copy verified; not live sync |
| HTML preview | Single-file sandbox; security/behavior verification pending |
| JSON/base64/URL utilities | Unit tests passed; browser tests pending |
| Python/Node/C# templates | Source only; actual runtimes not implemented |
| Git, SQLite, Debian/Xfce, full Code-OSS IDE | Planned |
| PWA cache | Cached ranges and disconnected page reopen verified in same context; atomic versioning, quota, full cold launch and installability outstanding |
| CodeQL, lockfile, root licence, verifiable badges, source compliance | Outstanding |

## Next highest-priority unblocked task

PR #1 is merged. Verify the merged-main Pages workflow and release evidence, then resolve existing licence/source compliance and lockfile. The pinned upstream README, LICENSE, LICENSE-MIT, THIRD-PARTY.md and package.json were inspected at b033dc7: SDK MIT and Linux GPL-2.0, upstream kernel/build components and BusyBox/graphics have their own notices; complete corresponding-source availability for exact distributed binaries still requires review. No additional runtime package was introduced. Add release/build commit marker and live-origin header/HTTP smoke tests to establish safe Pages cutover. Continue cache versioning/atomic offline preparation and persistent-profile cold restart, terminal resize/interrupt and project safety. No production routing change without origin/TLS validation and rollback. Follow ROADMAP dependency order.

## Session log format

Date / agent; starting and ending commit; tasks changed; tests and run URLs; production state; blockers and attempted fixes; next unblocked task. Keep latest status concise, append meaningful decisions to docs/DECISIONS.md, update ROADMAP and CHANGELOG as appropriate.
