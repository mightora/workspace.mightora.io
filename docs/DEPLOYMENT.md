# Deployment and migration runbook

Repository public; GitHub Pages source GitHub Actions. Main pipeline .github/workflows/pages.yml; CI .github/workflows/ci.yml. Node 24, npm install, npm test, npm run build, dist at origin root (default GitHub project subpath not supported). Site: https://workspace.mightora.io.

Last confirmed 2026-12-06: CI and GitHub Pages deployment for d72f3d95a060f4b622c1358919ded9a16d1f690f succeeded. Cloudflare DNS still CNAME workspace-mightora-io.pages.dev, proxied. GitHub Pages success does NOT establish production routing. Owner reported Pages custom domain configured. Cloudflare scoped rule Workspace cross-origin isolation exists, ID 9b4840f0093f4b969610118130d8ac44, sets COOP same-origin, COEP require-corp, CORP same-origin only for workspace.mightora.io. Re-query before changes; do not modify existing api.mightora.io rule.

## Safe cutover
- Verify current Pages deployment, custom domain ownership/configuration, origin availability, HTTPS certificate readiness and rollback plan. The certificate/DNS validation may require a temporary DNS-only record; do not imply prevalidation is always possible. Use minimal reversible changes and document any brief outage risk.
- Change only workspace.mightora.io CNAME to mightora.github.io when appropriate; follow GitHub Pages/Cloudflare current custom-domain/TLS guidance. Preserve old target for rollback. Use Full (strict) where applicable; never weaken zone-wide TLS or unrelated settings.
- Confirm authoritative DNS/proxy target, HTTP 200 correct commit/build marker, certificate, all required headers and actual browser crossOriginIsolated. Smoke test editor, terminal, offline, asset loads. Check cache behavior/versioning.
- If validation fails, revert to workspace-mightora-io.pages.dev, preserve diagnostics. Retain old deployment until replacement is verified; don't delete old project without explicit approval.
- No paid services or broad DNS changes. If connector cannot inspect Pages settings or HTTP/browser, document exact gap and use CI smoke tests/owner verification; don't claim cutover.

## Release
Run tests/build/audit; inspect actual workflow results. Add CodeQL and deployment smoke gates. Capture commit and run links in STATUS. Do not auto-deploy known-broken code; use branches/PRs for risky changes. Preserve storage and rollback compatibility.
