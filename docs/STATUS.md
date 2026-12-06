# Development status — 2026-12-06

This is a dated checkpoint, not live truth. Recheck at every session.

Baseline commit d72f3d95a060f4b622c1358919ded9a16d1f690f; CI https://github.com/mightora/workspace.mightora.io/actions/runs/47621990397 passed; GitHub Pages https://github.com/mightora/workspace.mightora.io/actions/runs/47621990332 passed. Public repository. Production CNAME still points to Cloudflare Pages; scoped isolation rule exists. Production origin switch, browser verification and retirement outstanding.

| Item | State |
|---|---|
| Static build/CI and Pages pipeline | Verified workflow success |
| Shared UI, full central footer, local assets | Implemented; visual/offline testing pending |
| Unkernel BusyBox boot, disk, xterm terminal | Implemented-unverified in actual browser |
| Monaco, multiple projects, import/export, templates | Implemented-unverified in actual browser |
| Guest file staging | One-way copy to /tmp; not live sync |
| HTML preview | Single-file sandbox; security/behavior verification pending |
| JSON/base64/URL utilities | Unit tests passed; browser tests pending |
| Python/Node/C# templates | Source only; actual runtimes not implemented |
| Git, SQLite, Debian/Xfce, full Code-OSS IDE | Planned |
| PWA cache | Implemented-unverified; range handling, versioning, offline cold boot outstanding |
| CodeQL, lockfile, root licence, verifiable badges, source compliance | Outstanding; repo tree inspected, no root licence/lockfile/CodeQL workflow found |

## Start here
First establish actual browser smoke tests with pinned Unkernel SDK, verify runtime API (including terminal resize, boot readiness and shutdown), run shell/project persistence and offline restart. Diagnose and fix failures rather than assuming the UI works. In parallel verify GitHub Pages cutover prerequisites; preserve production fallback. Then secure/rework storage and guest sync, implement real language environments and proceed by roadmap dependencies. Audit licensing/source distribution and security before adding packaged images. Add reliable regression/CI coverage and record results.

## Session log format
Date / agent; starting and ending commit; tasks changed; tests and run URLs; production state; blockers and attempted fixes; next unblocked task. Keep latest status concise, append meaningful decisions to docs/DECISIONS.md, update ROADMAP and CHANGELOG as appropriate.
