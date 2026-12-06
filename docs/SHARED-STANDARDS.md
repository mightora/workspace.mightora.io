# Workspace application of Mightora shared standards

Derived from the supplied Mightora Shared Development Standards for static web applications and the current official design-system guidance (reviewed 2026-12-06, upstream file SHA 3a17b2b53ad893f530ac4f3b758669a5ede0eed3). Re-fetch latest design instructions before UI work.

- Public source, preferably MIT for original code; link repository and licence. GitHub Actions tests/deploy, CodeQL and dependency scanning. Genuine linked build/test, CodeQL, MIT (only when actual), source and deployment evidence grouped immediately above footer. Explain independently inspectable source; no certification claims.
- Shared full Mightora logo, header, author and complete central footer; js-yaml before components; preserve YAML workaround where applicable. Use standard tokens, sticky header plus measured quick nav, responsive hamburger, keyboard focus. Author bio above footer area.
- Offline identity and functional parity for cached environments, all required assets local, no analytics/telemetry/external requests; generate from maintained source and test.
- Network transparency: describe local processing and required network requests, observed resource origins, instructions F12 > Network > Preserve log > reload > inspect; disclose limitations of timing API, not a security audit.
- Acceptance: latest design, tests/security, real badges and placement, online deployment, responsive/keyboard behavior, documented limitations.

## Explicit Workspace exceptions
1. Owner removed portable standalone HTML and ZIP distribution; use installable PWA and deliberate offline environment caching instead. Replace double-click HTML/ZIP acceptance tests with installability, cold offline restart, runtime execution, persistence and zero outbound requests. Do not reintroduce portable editions. JSON project backups and future machine snapshots are not portable app distributions.
2. To maintain cross-origin isolation and offline behavior, fetch official shared assets at build time and serve from the same origin. Keep upstream URLs in source/config where appropriate, rewrite deployed asset references locally; validate the full footer and bundle all images. Do not add runtime CDN dependencies.
