# Preconfigured Linux image generation (implementation branch)

The recipes in `images/profiles.json` target four genuine Debian ARM64 EROFS root filesystems, using the pinned Unkernel base, Xfce and native VSCodium. This is distinct from the existing .mwdeb installer: packages are installed at image-generation time. The pinned Unkernel source documents Zstandard support and LZ4 problems, so the builder uses Zstandard and checks the resulting filesystem with fsck.erofs. The distro name remains Debian for compatibility; each profile receives a distinct image identity. Browser import, native launch and digest-keyed independent disks are implemented on the development branch, pending acceptance.

| Profile | Additional tools | Guest RAM / disk target |
|---|---|---|
| Debian Desktop | Xfce, native VSCodium, Git, file manager, terminal | 2 GiB / 8 GiB |
| Mightora Web Development | Node.js, npm, TypeScript, Python, SQLite, C/C++ | 2 GiB / 8 GiB |
| Microsoft Development | .NET SDK 10.0.404 ARM64, Node.js, TypeScript, Python, SQLite | 3 GiB / 12 GiB |
| Infrastructure | Ansible, OpenSSH client, jq, rsync, ShellCheck, DNS tools, Python | 2 GiB / 8 GiB |

These are intended package sets, not verified browser compatibility. Power Platform CLI, PCF dependencies, Terraform/OpenTofu, Cloudflare CLI, Azure CLI, PostgreSQL and extensions are not yet included. Do not claim support before runtime tests and licence review.

## Local builder

Node 24 and Docker Linux containers on ARM64 (or working ARM64 emulation) are required. Allow several GB of disk. Run one command per environment:

```sh
node scripts/build-environment-image.mjs debian-desktop
node scripts/build-environment-image.mjs mightora-web
node scripts/build-environment-image.mjs microsoft-development
node scripts/build-environment-image.mjs infrastructure
```

Outputs are versioned single-file .mwimage bundles containing a real EROFS filesystem and separate provenance JSON files in local-images/; existing outputs are not overwritten. The builder verifies pinned base/VSCodium/.NET downloads, uses Debian-signed APT archives, records downloaded package hashes plus installed package/source versions, and checks the filesystem. Package resolution currently uses the signed rolling Debian archive; the recorded manifest is provenance, not yet a bit-for-bit reproducible lock. Toolchain container dependencies also need a future digest lock. Only trusted upstream inputs are accepted. Keep outputs local: the workflow retains JSON metadata only and never publishes image binaries.

In the development build, expand **Import preconfigured Linux environment**, choose the .mwimage once, and click Launch Desktop. Imports validate the file format, size, EROFS superblock and SHA-256; a locally supplied manifest is not an authenticity guarantee. Each profile/image digest has an independent named OPFS disk. Existing profile assignments are not overwritten: importing a different image for that profile is refused until a safe migration workflow exists. Keep original .mwimage files and backups; cache and OPFS are evictable. Images are limited to 1 GiB; verification temporarily allocates the complete image in browser memory. The matrix must verify real guest boot, native tool samples, Xfce/VSCodium and cold offline restart before production promotion. Existing desktop bundle, Essential, Alpine and Debian disks remain unchanged. Public automatic delivery requires separate source/redistribution review, measured image sizes and static hosting feasibility; no new proxy, Worker, account or paid service.

Upstream source: https://github.com/pithings/unkernel/tree/b033dc7/guest ; https://github.com/VSCodium/vscodium ; https://github.com/dotnet/core/blob/main/release-notes/10.0/10.0.15/release.json ; Debian package sources and copyright notices remain in installed root filesystem. This is not a licence approval.
