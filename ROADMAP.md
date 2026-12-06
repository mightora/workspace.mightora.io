# Mightora Workspace roadmap

Product direction (owner, 2026-12-06): a general-purpose local Linux workstation, not a specialist development toolkit. The Linux filesystem is canonical; tools should run inside Linux wherever practical. Keep legacy browser projects accessible without forcing migration. No specialist Power Platform labs in the core roadmap. Owner clarification: a usable graphical desktop, multiple environments and a full VS Code-class IDE are required. Proposed profiles: Essential, Alpine, Debian Desktop, Mightora Web Development, Microsoft Development and Infrastructure. Tool availability depends on actual ARM64 compatibility.

Execution order: resolve prerequisites first; use AGENTS.md, docs/STATUS.md and docs/ACCEPTANCE.md as the execution contract. Status is evidence-based, not inferred from a build. Prioritise a complete Linux workstation and native full IDE together. Phase 4A follows runtime, filesystem and desktop/bridge prerequisites. Work on independent slices while blocked.

- Phase 0: static deployment, shared brand, GitHub Pages migration and scoped Cloudflare headers.
- Phase 1: browser boot, terminal lifecycle, persistent disk, offline PWA acceptance tests.
- Phase 2: terminal-first Linux workspace, persistent /data/workspace, direct guest file manager, conflict-safe text editing, export and filesystem recovery. Legacy project library remains available for backups/migration.
- Phase 3: prebuilt offline Python, Node, C/C++, SQLite environments; optional general-purpose .NET toolchain.
- Phase 4: Debian/Xfce graphical desktop, input, full screen.
- Phase 5: standard Linux desktop applications, text editors, optional IDEs and package/environment management.
- Phase 6: PostgreSQL, web preview, snapshots, opt-in networking.
- Phase 7: optional Linux environments and application catalogue.
- Phase 8 (future, optional): browser-local x86 virtual machines, DOS and legacy Windows compatibility exploration.

## Execution backlog and gates
- [x] P0: GitHub Pages production cutover and browser isolation verified; old Pages project removed. [Production browser evidence](https://github.com/mightora/workspace.mightora.io/actions/runs/47627022173). Rollback is a prior known-good GitHub Pages build; intermittent post-cutover 404 root cause not established.
- [ ] P0: real browser boot/terminal, project staging and persistence; Playwright smoke tests and runtime API fixes. **Partial evidence:** Chromium 141 on Ubuntu 24.04 passed actual shell, terminal, project staging, shutdown and OPFS reload in [CI 47623501792](https://github.com/mightora/workspace.mightora.io/actions/runs/47623501792) at commit `1e03461459d725c3a3c5072dd0cec6912a7f2f54`; production boot and clean shutdown verified again in [Pages 47629390020](https://github.com/mightora/workspace.mightora.io/actions/runs/47629390020); resize/interrupt and other browsers remain open.
- [ ] P0: lockfile, licence/source compliance, CodeQL/dependency scanning, genuine quality badges and build provenance. npm lockfile and pinned Playwright, Node 24 npm ci, build commit marker and production gate verified; remaining licence/source compliance and scanning work is open.
- [ ] P0: offline cold boot, cache versioning, quota/range support and disconnected network test. **Partial evidence:** same CI run passed cached 206 response, disconnected page reopen, Linux execution and OPFS persistence in the same browser context; 4 byte-range unit tests passed. [CI 47627805071](https://github.com/mightora/workspace.mightora.io/actions/runs/47627805071) additionally verified transactional integrity-checked snapshot, interrupted-download recovery, quota/integrity failure unit tests, full Chromium process restart with local origin stopped, cached range and OPFS persistence. Production offline preparation, installability, real browser quota pressure, multi-version update/rollback and other browsers remain open.
- [ ] P1: canonical persistent Linux filesystem and file manager, conflict-safe text editing, safe backups and restore. **Partial evidence:** direct guest text file creation, editing, terminal/editor conflict detection, symlink refusal and cold restart passed [CI 47629103772](https://github.com/mightora/workspace.mightora.io/actions/runs/47629103772). Single-file download implemented; binary file handling, filesystem-wide backups and restore remain open. Legacy projects retained separately.
- [ ] P1: real Python and Node.js runtimes; offline examples and tests; TypeScript, local Git, SQLite.
- [ ] P1: environment catalogue, pinned downloadable image manifests, integrity/size checks and optional caching. **Verified slice:** Essential, Alpine and Debian with independent named OPFS disks, pinned user-imported EROFS images, hash validation and cold offline boot passed CI 47630762082. Preconfigured desktop/toolchain profiles and backup/clone/restore remain outstanding.
- [ ] P2: C/C++, .NET compatibility spike, multi-file preview, debugger and local guest bridge.
- [ ] P2: Debian/Xfce and full IDE Phase 4A, then standard Linux desktop applications and remaining phases. **Feasibility passed:** [Debian browser experiment 47629444838](https://github.com/mightora/workspace.mightora.io/actions/runs/47629444838) booted Debian 13.7 ARM64 with APT 3.0.4, 512 MiB, pinned 77,791,232-byte image, same-origin ranges and OPFS persistence. No guest networking; not published. Real guest framebuffer pixels and keyboard/pointer input verified in CI 47630762082. Xfce and native VSCodium 1.126.04524 ARM64 installed in CI 47630814734; CLI version passed, Xfce session started, guest RFB connection refused before readiness. Full graphical desktop/IDE not yet accepted. Desktop binaries not published.
- [ ] P3: advanced workspaces, PostgreSQL, snapshots, standard Linux application catalogue, optional networking only after explicit review.

## Phase 4A — Required full Linux IDE

Provide a full native IDE as a core product milestone; the legacy Monaco workbench is not a substitute. Target Code - OSS / VSCodium running inside the local Debian ARM64 guest, with a graphical desktop integration; evaluate code-server as a browser-native alternative only if its guest HTTP and WebSocket transport can be bridged entirely within the browser. No remote compute, tunnel, public guest port or paid infrastructure. Evaluate official Microsoft VS Code only if its distribution and extension terms explicitly permit the intended use; do not redistribute proprietary Microsoft assets or Marketplace extensions without permission. Use Open VSX or locally imported compatible VSIX packages subject to their licences; do not assume Microsoft Marketplace, Copilot, Pylance or proprietary extensions are available.

- [ ] Spike: Debian ARM64 boot verified in CI experiment above; run a pinned Code - OSS/VSCodium build or code-server, measure memory/startup and confirm browser/device support. Test Electron/Chromium requirements, guest graphics or HTTP plus WebSocket bridge, and isolation.
- [ ] Package an optional, versioned, integrity-checked IDE environment with runtime dependencies, licences and corresponding source where required. Respect GitHub Pages asset/site limits; investigate chunked assets. Cache all required files for offline launch.
- [ ] Add a Launch full IDE action, full-screen/windowed modes, lifecycle controls and clear resource requirements. Keep Monaco available on low-memory devices.
- [ ] Share project filesystem with the lightweight editor, integrated guest terminal, Git repositories and installed language toolchains. Prevent conflicting writes and protect user project backups.
- [ ] Validate Explorer, tabs, command palette, search/replace, settings, themes, keybindings, integrated terminal, Git changes/history, tasks, debugging and language servers with compatible extensions.
- [ ] Support optional Open VSX discovery and offline VSIX import, explicit network consent for downloads, extension licence/compatibility checks and persistent settings. Default guest network remains disabled.
- [ ] Acceptance: launch and reopen a project, edit/save files both ways, run and debug a sample project, commit to local Git, install a compatible extension, restart offline with all required assets cached, restore settings and project files, verify zero external runtime requests in offline mode. Test Chromium, Firefox and Safari where supported; document unsupported combinations and performance limits.

Dependencies: reliable local Linux boot, shared filesystem, language runtimes and image distribution; graphical integration for desktop Code - OSS or a proven local WebSocket bridge for code-server. This is a feasibility-gated milestone, not a claim that the full IDE currently works.

References: https://github.com/microsoft/vscode ; https://github.com/VSCodium/vscodium ; https://github.com/coder/code-server ; https://code.visualstudio.com/docs/supporting/faq ; https://open-vsx.org/

## Phase 8 — Optional local x86, DOS and Windows virtual machines (future exploration)

Keep the general-purpose Linux workstation as the core product. Explore a separate, optional browser-local virtual machine capability after the existing Linux desktop and full IDE milestones; do not replace or delay them. All items below are proposed and unverified.

- [ ] Evaluate v86 (JavaScript/WebAssembly x86 PC emulation), PCjs (JavaScript historical PC emulation) and js-dos (DOSBox-based DOS/Windows 9x workloads); compare compatibility, performance, licensing and integration cost before selecting an engine.
- [ ] Prototype FreeDOS and lightweight x86 Linux; investigate ReactOS compatibility and stability. Consider Windows 3.x, 95, 98, 2000 and XP with user-supplied lawfully licensed media, subject to demonstrated boot and application compatibility. Do not redistribute proprietary OS images, BIOS assets or applications without permission. Modern Windows 10/11 is not a committed target.
- [ ] Explore a VirtualBox-style local machine manager: named machines, create/import/delete, start/stop/restart, configurable RAM and virtual disks, local ISO/disk mounting, graphical console, keyboard/pointer and full-screen controls.
- [ ] Investigate independent persistent machine disks using OPFS or IndexedDB, storage quotas, snapshots, clone, export/import, backup/restore and safe handling of untrusted guest images. Preserve existing Linux environments and their storage.
- [ ] Explore downloadable/cached emulator and legally redistributable guest assets, integrity-checked manifests, offline boot and restart; assess GitHub Pages size limits and offline packaging feasibility. No backend compute or paid infrastructure by default.
- [ ] Keep guest networking disabled by default. Treat virtual-machine networking and external connectivity as separate, opt-in, feasibility- and security-reviewed work; no public exposure or assumption of direct browser networking.
- [ ] Acceptance before promoting any feature: actual guest boot and application execution, persistent disk and snapshot recovery, offline restart, resource/performance measurements, desktop and mobile browser compatibility (including Safari/iOS where supported), isolation, keyboard accessibility and licence/source compliance. Publish tested compatibility and explicit limitations rather than claiming support for unverified operating systems.

References: https://github.com/copy/v86 ; https://www.pcjs.org/ ; https://js-dos.com/ ; https://www.freedos.org/ ; https://reactos.org/

Release gates: actual browser execution, offline restart, storage recovery, security scanning, licence/source compliance, mobile and keyboard tests. No portable standalone edition. No paid infrastructure by default. Do not mark untested features complete.
