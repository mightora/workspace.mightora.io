# Preconfigured Linux image generation

The recipes in `images/profiles.json` target four genuine Debian ARM64 EROFS root filesystems, using the pinned Unkernel base, Xfce and native VSCodium. This is distinct from the existing .mwdeb installer: packages are installed at image-generation time. The pinned Unkernel source documents Zstandard support and LZ4 problems, so the builder uses Zstandard and checks the resulting filesystem with fsck.erofs. The distro name remains Debian for compatibility; each profile receives a distinct image identity. Browser import, native launch and digest-keyed independent disks are implemented on main, with per-profile acceptance evidence in STATUS.

| Profile | Additional tools | Guest RAM / disk target |
|---|---|---|
| Debian Desktop | Xfce, native VSCodium, Git, file manager, terminal | 2 GiB / 8 GiB |
| Mightora Web Development | Node.js, npm, TypeScript, Python, SQLite, C/C++ | 2 GiB / 8 GiB |
| Microsoft Development | .NET SDK 10.0.404 ARM64, Node.js, TypeScript, Python, SQLite | 3 GiB / 12 GiB |
| Infrastructure | Ansible, OpenSSH client, jq, rsync, ShellCheck, DNS tools, Python | 2 GiB / 8 GiB |

All four images were built and filesystem-checked in [CI 47646392872](https://github.com/mightora/workspace.mightora.io/actions/runs/47646392872). Raw EROFS sizes were 457510912, 631447552, 805400576 and 494551040 bytes respectively. All four profiles also passed native IDE, tools, persistence and disconnected restart in [CI 47646624057](https://github.com/mightora/workspace.mightora.io/actions/runs/47646624057). Power Platform CLI, PCF dependencies, Terraform/OpenTofu, Cloudflare CLI, Azure CLI, PostgreSQL and extensions are not yet included. Do not claim support before runtime tests and licence review.

## Local builder

Node 24 and Docker Linux containers on ARM64 (or working ARM64 emulation) are required. Allow several GB of disk. Run one command per environment:

```sh
node scripts/build-environment-image.mjs debian-desktop
node scripts/build-environment-image.mjs mightora-web
node scripts/build-environment-image.mjs microsoft-development
node scripts/build-environment-image.mjs infrastructure
```

Outputs are versioned single-file .mwimage bundles containing a real EROFS filesystem and separate provenance JSON files in local-images/; existing outputs are not overwritten. The builder verifies pinned base/VSCodium/.NET downloads, uses Debian-signed APT archives, records downloaded package hashes plus installed package/source versions, and checks the filesystem. Package resolution currently uses the signed rolling Debian archive; the recorded manifest is provenance, not yet a bit-for-bit reproducible lock. Toolchain container dependencies also need a future digest lock. Only trusted upstream inputs are accepted. Keep outputs local: the workflow retains JSON metadata only and never publishes image binaries.

In the application, expand **Import preconfigured Linux environment**, choose the .mwimage once, and click Launch Desktop. Imports validate the file format, size, EROFS superblock and SHA-256; a locally supplied manifest is not an authenticity guarantee. Each profile/image digest has an independent named OPFS disk. Existing profile assignments are not overwritten: importing a different image for that profile is refused until a safe migration workflow exists. Keep original .mwimage files and backups; cache and OPFS are evictable. Images are limited to 1 GiB; verification temporarily allocates the complete image in browser memory. The matrix must verify real guest boot, native tool samples, Xfce/VSCodium and cold offline restart before production promotion. Existing desktop bundle, Essential, Alpine and Debian disks remain unchanged. Public automatic delivery requires separate source/redistribution review, measured image sizes and static hosting feasibility; no new proxy, Worker, account or paid service.

Upstream source: https://github.com/pithings/unkernel/tree/b033dc7/guest ; https://github.com/VSCodium/vscodium ; https://github.com/dotnet/core/blob/main/release-notes/10.0/10.0.15/release.json ; Debian package sources and copyright notices remain in installed root filesystem. This is not a licence approval.

## Candidate static distribution

The four measured images total 2,389,010,048 bytes before website assets; do not bundle them all into GitHub Pages (published site limit 1 GB). Consider versioned GitHub Release assets with direct browser file download followed by single-file local import, subject to terms, complete licence/corresponding-source review and actual published-asset verification. Each measured file is below the documented 2 GiB per-file release limit; GitHub documents no total release size or bandwidth limit. This avoids programmatic cross-origin fetch and does not introduce a proxy or new infrastructure. It is a proposal, not a published download, and does not establish automatic browser-fetch support. See https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases and https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits.

## Release inventory gate

The metadata-only source inventory workflow reuses the four successful build provenance artifacts from run 47646624057 (no image rebuild, no binary publication). It resolves exact installed Debian source versions including packages inherited from the base, records unique archive sizes/URIs and unresolved versions, and flags Unkernel, VSCodium/Electron and .NET for separate source and licence review. The workflow never grants publication approval. Existing build artifacts expire after seven days: for a future release, run the inventory against that release's exact provenance and retain source/notice evidence durably. Signed rolling indexes may no longer contain an exact version: use a verified snapshot or equivalent archived source, not a newer substitute. Before public release, retain complete required corresponding source and build instructions, review non-dpkg files and embedded components, then publish the approved versioned binary and source together as applicable. A URL list alone is not sufficient.

Official references for release review: [Debian redistribution obligations](https://www.debian.org/CD/vendors/legal), [Debian package copyright requirements](https://www.debian.org/doc/debian-policy/ch-archive.html), [VSCodium upstream build and licence](https://github.com/VSCodium/vscodium), [.NET redistribution and notices](https://github.com/dotnet/core/blob/main/license-information.md), and [GitHub release file limits](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases). Use the exact binary's notices and source version rather than treating upstream project-level MIT licences as sufficient for all embedded dependencies. Prefer separate versioned source archives alongside binaries, not an unmaintained list of links or a quota-monitored service.
