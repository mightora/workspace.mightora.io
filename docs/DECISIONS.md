# Architecture decisions

- ADR-001: Static GitHub Pages target, Cloudflare Free proxy/headers; former Cloudflare Pages origin retired after successful cutover; rollback via known-good GitHub Pages build. No backend compute, required accounts or paid infrastructure.
- ADR-002: Offline installable PWA with selected environments; standalone HTML/ZIP explicitly excluded by owner. Project exports remain required.
- ADR-003: Local build-time snapshots of official shared UI/footer/images to preserve offline and isolation; central design guidance remains authoritative.
- ADR-004: Browser-local Unkernel Linux, guest networking disabled. Keep browser-native and guest runtimes distinct.
- ADR-005: Lightweight Monaco workbench plus optional full Code-OSS/VSCodium or local code-server feasibility milestone; no unlicensed redistribution.
- ADR-006: Current project staging is one-way; future canonical filesystem and conflict resolution required before claiming shared live filesystem.
- ADR-007: Evidence-gated autonomous development; preserve old production and user data; no approval for routine implementation, approval for destructive/cost/security-boundary changes.

- ADR-008 (2026-12-06): Stage offline assets in a separate cache, validate manifest sizes and SHA-256 hashes, publish active pointer only when complete. Keep prior complete snapshot and legacy cache for migration; on failure discard staging without modifying active pointer. Trade-off: more temporary storage and per-asset hashing memory; full quota pressure and multi-version rollout still require testing. No changes to user project or OPFS storage.

- ADR-009 (2026-12-06): Owner requested a general-purpose Linux workspace. Prioritise the real Linux terminal, persistent guest files and standard Linux desktop/apps. Use /data/workspace as shell starting directory and canonical direct file panel. Retain original browser project storage and optional editor for access/backup rather than destructive migration. Specialist Power Platform labs removed from core roadmap. Explicit reopen/refresh and stale-content checks instead of background sync; binary operations and advanced filesystem commands remain terminal-based. No new networking, runtime packages or infrastructure.

- ADR-010 (2026-12-06): Multiple persistent Linux environments and full graphical desktop/native VS Code-class IDE are owner requirements. Preserve original kwdata disk; use named disks per distro and locally imported pinned upstream images until redistribution obligations are resolved. Separate cached images from app cache. Native VSCodium preferred over Monaco; test guest-only desktop transport. Proposed development profiles are implementation decisions, not yet shipped. No new guest networking or public guest ports.

- ADR-011 (2026-12-06): Owner requires simple one-click launch rather than manual package setup. Use automatic verified image acquisition, independent desktop disk and manifest-driven package installation, with noVNC over local guest bytes. No public package relay or redistribution until approved/compliant. Upstream browser CORS probe succeeded for Unkernel Debian image but not tested Debian package mirrors or pinned GitHub VSCodium asset. Keep desktop hidden from unprovisioned public sessions until package delivery is resolved; remove unexplained blank framebuffer. CI-only assets are not production release approval.

- ADR-012 (2026-12-06): Owner withdrew Cloudflare relay approval because ongoing quota monitoring is unwanted. Retain static GitHub Pages, Cloudflare DNS/proxy/headers only. Add optional one-file, locally built trusted desktop package data import for early use without public binary redistribution; not a portable web app and not the final public one-click experience. Package hashes check integrity, not authenticity of arbitrary local inputs. Do not introduce a Worker, proxy, paid resource or quota-monitored backend. Automatic public desktop remains gated.

New ADRs: date, context, choice, alternatives, consequences, tests and rollback. Do not record guesses as user decisions.
