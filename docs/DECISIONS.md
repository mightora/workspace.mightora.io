# Architecture decisions

- ADR-001: Static GitHub Pages target, Cloudflare Free proxy/headers; existing Cloudflare Pages retained as migration fallback. No backend compute, required accounts or paid infrastructure.
- ADR-002: Offline installable PWA with selected environments; standalone HTML/ZIP explicitly excluded by owner. Project exports remain required.
- ADR-003: Local build-time snapshots of official shared UI/footer/images to preserve offline and isolation; central design guidance remains authoritative.
- ADR-004: Browser-local Unkernel Linux, guest networking disabled. Keep browser-native and guest runtimes distinct.
- ADR-005: Lightweight Monaco workbench plus optional full Code-OSS/VSCodium or local code-server feasibility milestone; no unlicensed redistribution.
- ADR-006: Current project staging is one-way; future canonical filesystem and conflict resolution required before claiming shared live filesystem.
- ADR-007: Evidence-gated autonomous development; preserve old production and user data; no approval for routine implementation, approval for destructive/cost/security-boundary changes.

New ADRs: date, context, choice, alternatives, consequences, tests and rollback. Do not record guesses as user decisions.
