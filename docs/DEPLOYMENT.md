# Deployment and migration runbook

Repository public; GitHub Pages source GitHub Actions. Main pipeline .github/workflows/pages.yml; CI .github/workflows/ci.yml. Node 24, npm install, npm test, npm run build, dist at origin root (default GitHub project subpath not supported). Site: https://workspace.mightora.io.

Last confirmed 2026-12-06: GitHub Pages is the production origin. Cloudflare CNAME workspace.mightora.io points to mightora.github.io, proxied, automatic TTL. Strict origin TLS and public HTTPS passed [origin verification](https://github.com/mightora/workspace.mightora.io/actions/runs/47625332921); [production Chromium verification](https://github.com/mightora/workspace.mightora.io/actions/runs/47626738554) passed public HTTPS, all three isolation headers, browser crossOriginIsolated, real Linux uname and clean shutdown. Cloudflare scoped rule Workspace cross-origin isolation (ID 9b4840f0093f4b969610118130d8ac44) remains required. Old Pages project workspace-mightora-io was deleted after owner approval and successful tests; list/read-back confirmed absence and unchanged DNS. Do not use old pages.dev target for rollback. Restore a prior known-good GitHub Pages build instead; a Cloudflare Pages fallback would require recreation. Do not modify unrelated api.mightora.io rule.

## Safe cutover
- Verify current Pages deployment, custom domain ownership/configuration, origin availability, HTTPS certificate readiness and rollback plan. The certificate/DNS validation may require a temporary DNS-only record; do not imply prevalidation is always possible. Use minimal reversible changes and document any brief outage risk.
- Change only workspace.mightora.io CNAME to mightora.github.io when appropriate; follow GitHub Pages/Cloudflare current custom-domain/TLS guidance. Preserve old target for rollback. Use Full (strict) where applicable; never weaken zone-wide TLS or unrelated settings.
- Confirm authoritative DNS/proxy target, HTTP 200 correct commit/build marker, certificate, all required headers and actual browser crossOriginIsolated. Smoke test editor, terminal, offline, asset loads. Check cache behavior/versioning.
- If validation fails, restore a known-good deployment, preserve diagnostics. Retain old deployment until replacement is verified; don't delete old project without explicit approval.
- No paid services or broad DNS changes. If connector cannot inspect Pages settings or HTTP/browser, document exact gap and use CI smoke tests/owner verification; don't claim cutover.

## Release
Run tests/build/audit; inspect actual workflow results. Add CodeQL and deployment smoke gates. Capture commit and run links in STATUS. Do not auto-deploy known-broken code; use branches/PRs for risky changes. Preserve storage and rollback compatibility.
