# Changelog
## Unreleased — simplified workspace launch
- Add a visual workspace picker, Quick Start, guided local setup, recent workspace resume and collapsed advanced settings. Existing Linux runtime and data identities preserved. Public desktop downloads remain gated; verification pending.
## Unreleased — preconfigured Linux image generation (development)
- Add versioned Debian Desktop, Web, Microsoft and Infrastructure ARM64 EROFS build recipes, local generation and metadata-only CI. Single-file local EROFS import, separate persistent disks and native desktop launch implemented on development branch. Build and guest acceptance pending; no public images.
## Unreleased — static-only desktop provisioning
- Automatic pinned Alpine/Debian image acquisition verified against actual upstream and cold offline restart.
- Add experimental one-file locally built desktop package data import; no binary distribution or new infrastructure. Local desktop acceptance pending.
- Remove proposed Cloudflare package relay at owner request.
## Unreleased — desktop launcher (development; public package release gated)
- Add automatic first-launch Linux image download, dedicated Debian Desktop profile, native Xfce and VSCodium launcher with local noVNC channel, package hash verification and independent persistent disk.
- Integrated browser test verifies desktop installation, native IDE window and cold offline relaunch. Public package manifest stays empty pending delivery/source review.
## Unreleased — multiple Linux environments and graphical display
- Add verified local Alpine/Debian image import, independent persistent disks, and real guest framebuffer canvas with focused keyboard/pointer input.
- Test all three environments after cold offline restart and actual guest display/input. Full Xfce and native IDE remain separate experiments.
## Unreleased — Linux-first workspace
- Put the actual Linux terminal first, start in persistent /data/workspace, add direct guest text-file panel with stale-write and symbolic-link checks, and retain legacy browser projects separately.
- Refocus the roadmap on standard Linux tools and graphical desktop rather than specialist labs.
## Previous unreleased — offline reliability and reproducible release
- Commit npm-generated dependency lockfile, including Playwright; use npm ci in CI and release builds.
- Add post-deploy strict HTTPS, exact build commit, isolation and actual browser Linux smoke check.
- Generate a versioned SHA-256 asset manifest and build commit marker; verify every downloaded asset before switching the active offline cache. Keep the last complete snapshot on failed refresh.
- Add offline preparation progress and a Chromium persistent-profile cold restart test, including interrupted-download recovery.
## Previous unreleased — browser acceptance
- Require successful guest shell execution before reporting Linux ready; prevent commands and duplicate shutdown requests during lifecycle transitions.
- Serve single byte-range responses from complete cached assets when disconnected, with exact 206/416 headers and unit tests. Cache versioning and atomic updates remain outstanding.
- Add Playwright Chromium smoke tests for real guest execution, editor, terminal, project staging, OPFS persistence, offline range requests, offline restart and external request detection; pin the CI browser runner to Ubuntu 24.04. Browser acceptance is not complete until the run passes.
## 0.2.0 (experimental)
Monaco editor, xterm.js console, multiple local projects, six source templates, project staging to Linux, sandboxed HTML preview, JSON/Base64/URL utilities. Runtime and offline browser acceptance tests pending.
## 0.1.0
Initial Linux runtime, shared branding and static hosting.
