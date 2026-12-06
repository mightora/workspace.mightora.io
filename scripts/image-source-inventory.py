#!/usr/bin/env python3
"""Resolve exact Debian source identities from previously verified image metadata.
Metadata only: this is not a redistribution authorisation or a source archive."""
import json, pathlib, re, subprocess, sys
from urllib.parse import urlsplit

expected = {"debian-desktop", "mightora-web", "microsoft-development", "infrastructure"}
root, output = map(pathlib.Path, sys.argv[1:3])
profiles, sources, separate = {}, {}, {}
for path in sorted(root.rglob("*.json")):
    m = json.loads(path.read_text())
    profile = m["profile"]
    if profile not in expected or profile in profiles or m["architecture"] != "arm64" or m["format"] != "erofs":
        raise ValueError("Unexpected or duplicate profile metadata: " + str(path))
    if not re.fullmatch(r"[a-f0-9]{64}", m["sha256"]):
        raise ValueError("Missing image digest")
    packages = []
    for entry in m["packages"]:
        name, version, arch, source, source_version = entry
        if arch not in ("arm64", "all"):
            raise ValueError("Unexpected architecture: " + arch)
        p = dict(package=name, version=version, architecture=arch)
        packages.append(p)
        if name.split(":")[0] == "codium":
            p["review"] = "VSCodium, Code-OSS, Electron and embedded components"
            separate["VSCodium"] = m["codium"]
            continue
        if not re.fullmatch(r"[a-z0-9][a-z0-9+.-]*", source) or not re.fullmatch(r"[A-Za-z0-9.+:~\-]+", source_version):
            raise ValueError("Missing or invalid exact Debian source identity: " + str(entry))
        key = source + "=" + source_version
        p["source"] = key
        sources.setdefault(key, {"package": source, "version": source_version, "profiles": []})
        if profile not in sources[key]["profiles"]:
            sources[key]["profiles"].append(profile)
    profiles[profile] = {"sha256": m["sha256"], "bytes": m["bytes"], "recipeVersion": m["recipeVersion"], "packages": packages}
    separate["Unkernel base"] = m["base"]
    if "dotnet" in m:
        separate[".NET SDK"] = m["dotnet"]
if set(profiles) != expected:
    raise ValueError("Missing profiles: " + str(expected - set(profiles)))
for key, item in sorted(sources.items()):
    result = subprocess.run(["apt-get", "--print-uris", "--download-only", "source", key], capture_output=True, text=True)
    archives = []
    for line in result.stdout.splitlines():
        match = re.fullmatch(r"'([^']+)' (\S+) (\d+) (\S+)", line)
        if not match:
            continue
        url, filename, size, checksum = match.groups()
        parsed = urlsplit(url)
        if parsed.scheme not in ("http", "https") or parsed.hostname not in ("deb.debian.org", "security.debian.org"):
            raise ValueError("Unexpected archive URL: " + url)
        archives.append(dict(url=url.replace("http://", "https://", 1), filename=filename, bytes=int(size), apt_checksum=checksum))
    item.update(resolved=result.returncode == 0 and bool(archives), archives=archives, error=result.stderr[-1000:] if result.returncode else "")
unique = {a["url"]: a for s in sources.values() for a in s["archives"]}
report = dict(schema=1, evidence_run=47646624057, profiles=profiles, sources=sources,
              separate_review=separate, unresolved=[k for k, v in sources.items() if not v["resolved"]],
              source_archive_bytes=sum(a["bytes"] for a in unique.values()), release_approved=False,
              limitations=["APT URI resolution is not source retention or licence approval", "Base files outside dpkg, fonts, embedded dependencies, build scripts, notices and corresponding-source obligations need separate review"])
output.write_text(json.dumps(report, indent=2)+"\n")
print(json.dumps({"profiles": list(profiles), "binary_packages": {k: len(v["packages"]) for k,v in profiles.items()}, "unique_debian_source_versions": len(sources), "unresolved": report["unresolved"], "source_archive_bytes": report["source_archive_bytes"], "release_approved": False}))
