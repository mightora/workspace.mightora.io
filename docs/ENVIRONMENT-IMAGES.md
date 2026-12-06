# Preconfigured Linux image generation (implementation branch)

The recipes in `images/profiles.json` target four genuine Debian ARM64 EROFS root filesystems, using the pinned Unkernel base, Xfce and native VSCodium. This is distinct from the existing .mwdeb installer: packages are installed at image-generation time. The pinned Unkernel source documents Zstandard support and LZ4 problems, so the builder uses Zstandard and checks the resulting filesystem with fsck.erofs. The distro name remains Debian for compatibility; each profile receives a distinct image identity. Browser integration and independent named disks are the next release gate.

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

Outputs are versioned .erofs and JSON files in local-images/; existing outputs are not overwritten. The builder verifies pinned base/VSCodium/.NET downloads, uses Debian-signed APT archives, records downloaded package hashes plus installed package/source versions, and checks the filesystem. Package resolution currently uses the signed rolling Debian archive; the recorded manifest is provenance, not yet a bit-for-bit reproducible lock. Toolchain container dependencies also need a future digest lock. Only trusted upstream inputs are accepted. Keep outputs local: the workflow retains JSON metadata only and never publishes image binaries.

The static application cannot yet import these custom images. First validate real guest boot, native tools and desktop, then integrate local manifest/image import with hash and size checks, independent OPFS disks and cold offline restart. Keep existing desktop bundle, Essential, Alpine and Debian disks unchanged. Public automatic delivery requires separate source/redistribution review, measured image sizes and static hosting feasibility; no new proxy, Worker, account or paid service.

Upstream source: https://github.com/pithings/unkernel/tree/b033dc7/guest ; https://github.com/VSCodium/vscodium ; https://github.com/dotnet/core/blob/main/release-notes/10.0/10.0.15/release.json ; Debian package sources and copyright notices remain in installed root filesystem. This is not a licence approval.
