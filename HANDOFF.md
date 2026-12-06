# Reusable agent handoff — build the environment images

Continue Mightora Workspace at https://github.com/mightora/workspace.mightora.io and https://workspace.mightora.io.

Read AGENTS.md first, particularly the release-first direction. Read ROADMAP.md, docs/STATUS.md, docs/ARCHITECTURE.md, docs/ACCEPTANCE.md, docs/DEPLOYMENT.md, docs/DECISIONS.md, docs/SHARED-STANDARDS.md, docs/DESKTOP-SETUP.md, README.md and CHANGELOG.md. Inspect actual main, latest deployment and source. The repository is the source of truth. You are authorised to implement, commit, merge and deploy routine changes without requesting confirmation.

## Next milestone: preconfigured environment images
Build all Linux environment profiles in ROADMAP.md, in practical increments:
1. Preserve Linux Essential, Alpine and Debian base profiles, their existing disk names and user data.
2. Debian Desktop: Xfce, native VSCodium, terminal, file manager and Git. Reuse the proven local desktop and guest-only noVNC integration.
3. Mightora Web Development: desktop/IDE, real Node.js, TypeScript, Python, Git, SQLite and compatible web development tools.
4. Microsoft Development: desktop/IDE, real ARM64-compatible .NET/C# tooling, Power Platform CLI/PCF/custom connector tooling only where compatibility and redistribution terms permit; clearly distinguish unavailable tools. No specialist labs replacing the general workspace.
5. Infrastructure: desktop/IDE and compatible Linux, cloud and automation tools (e.g. Terraform and Cloudflare tooling, subject to licence and ARM64 feasibility).
6. Continue roadmap language environments, C/C++, PostgreSQL, standard applications and optional application catalogue as applicable. Phase 8 x86/DOS/Windows is separate future exploration; no unlicensed proprietary media.

Use a maintainable versioned build recipe, shared base, pinned package identities and hashes, architecture and resource requirements, licence notices/corresponding source, reproducible manifests, independent persistent disks, offline caching and simple launch/resume UX. Prefer preconfigured EROFS images if compatible with the pinned Unkernel SDK; verify actual builder/overlay requirements rather than assuming. Provide a local builder/import fallback while public static distribution is blocked. Do not publish unreviewed binaries. Do not confuse source templates, package bundles or mock screenshots with bootable preconfigured images. Choose compatible packages within the roadmap; document decisions.

## Current checkpoint
PR #6 merged `32a38df5b7a5e307631117a8c1cd6a65427ed420`. Production Pages 47640726704 passed, including exact SHA, isolation headers, live setup UI and Linux boot/shutdown. Integrated desktop CI 47639043452 passed Xfce, native VSCodium 1.126.04524 and cold offline restart from a locally built .mwdeb. Upstream Alpine/Debian download CI 47636848925 passed. User still needs first-time local desktop setup file; preconfigured public image delivery is NOT complete. Current scripts/build-desktop-bundle.mjs and src/desktop*.js are reusable. Source inventory: 290 binary packages, 192 Debian source versions resolved, 281696836 binary bytes and 957149654 source archive bytes, not licence approval. 162 candidate upstream URLs did not provide valid required browser-readable package bytes. See STATUS for evidence and limitations.

## Constraints and execution
GitHub Pages static hosting; existing Cloudflare DNS/proxy/security headers only. No Worker, quota-monitored backend, paid service, external package proxy, mandatory account, guest networking by default, remote compute, or portable HTML/ZIP edition. Keep actual Linux filesystem canonical, preserve old projects and user data. Do not distribute proprietary Microsoft VS Code/Marketplace assets or other unreviewed software. Respect static hosting limits and terms. Use shared Mightora design standards.

Release-first: reuse existing successful evidence for unchanged code; one proportionate validation pass for new behaviour. Do not repeat proven desktop feasibility or full installation tests for unrelated changes. Implement and release working increments promptly; do not wait for all future roadmap items or optional tests. Retain material security, data-protection, functional and licence gates. Distinguish product defects from fixture failures. Record exact evidence, limitations, commit/run links and next action in STATUS, update ROADMAP/CHANGELOG as warranted. Never claim deployment without evidence or promise background work. Continue autonomously within the current session.

## Image build checkpoint
The `roadmap/preconfigured-images` branch introduces the versioned recipe matrix and actual local EROFS generator. Read [docs/ENVIRONMENT-IMAGES.md](docs/ENVIRONMENT-IMAGES.md). The branch now also implements a single .mwimage local import with hash-verified cached EROFS and separate digest-keyed disks. Inspect per-profile build and actual browser acceptance matrix logs before promoting any image. Do not claim launch support until passing evidence. Main remains the last proven application release. Do not upload the generated binaries.

Checkpoint: PR #7, implementation SHA 0e092a1cfc561550e64b900e9b1af18482b937d3. Existing regression CI 47646624081 passed; new image/browser matrix 47646624057 running at last read-back. Inspect completed jobs before claiming image availability. No production deployment of this branch yet. See STATUS and ENVIRONMENT-IMAGES.md. Do not rerun prior passing tests for documentation-only changes.
