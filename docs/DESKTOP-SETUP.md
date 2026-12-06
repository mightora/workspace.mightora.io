# Experimental local desktop setup

The intended public experience is one-click launch. Automatic public package delivery is not yet enabled. This optional advanced route lets a developer create a **single data bundle** on their own computer; it does not require any relay, hosting account, or uploading package binaries. It is not a portable copy of the web app.

## Build once on your computer

Prerequisites: Node.js 24, Git, Docker running Linux containers, a few GB of free disk space. Use a supported desktop-class Chromium browser for the Linux workspace; mobile and Safari remain unverified.

```sh
git clone https://github.com/mightora/workspace.mightora.io.git
cd workspace.mightora.io
node scripts/build-desktop-bundle.mjs
```

During development use the `roadmap/desktop-profile` branch until these changes are merged. Docker obtains ARM64 packages from signed Debian repositories; the script downloads VSCodium 1.126.04524 and verifies the exact upstream release SHA-256. Debian package versions are resolved against the current signed archive and recorded by hash; not a fully reproducible snapshot. The output is `mightora-debian-desktop.mwdeb` (approximately 282 MB in the tested configuration). Keep it local. No automated redistribution is included. Package licenses remain applicable.

## Import once, launch thereafter

1. Open the desktop-enabled build of Workspace.
2. Under Linux environments, expand **Advanced: set up a desktop from a locally built bundle**.
3. Choose the `.mwdeb` file you just created.
4. Click **Launch Desktop**. The pinned Debian base image is downloaded and verified if not already cached. Package sizes and hashes are checked before installing inside the isolated Linux guest.
5. Open VSCodium using the button above the graphical display. Shut down using Workspace controls.
6. Use **Prepare offline** to cache the app itself. The installed desktop and files remain on the independent persistent browser disk. On later visits choose Launch Desktop again; the bundle is not needed unless local storage was removed or installation failed.

The manifest verifies integrity, not provenance of arbitrary imported files; only import trusted local bundles. The desktop uses approximately 2 GiB guest RAM and a sparse 8 GiB virtual disk, in addition to browser overhead. Disk and cache can be evicted or removed by browser settings; keep separate backups of important files. This is still experimental, not an endorsed desktop distribution.

## Release boundary

Do not publish a desktop package bundle or enable automatic public installation until package redistribution/source and hosting constraints are reviewed. No Cloudflare Worker, download proxy, public guest networking or quota-monitored backend. GitHub Pages and the existing scoped Cloudflare proxy are the only public hosting architecture.
