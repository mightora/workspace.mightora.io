#!/usr/bin/env python3
"""Build-time/CI-only source inventory; never publish packages automatically."""
import hashlib, json, pathlib, re, subprocess, sys
from urllib.parse import urlsplit

directory = pathlib.Path(sys.argv[1])
output = pathlib.Path(sys.argv[2])
packages = []
sources = {}
def run(*args):
    return subprocess.check_output(args, text=True)
def field(path, name):
    return run("dpkg-deb", "-f", str(path), name).strip()
def digest(path):
    h=hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda:f.read(1024*1024), b""): h.update(chunk)
    return h.hexdigest()
for path in sorted(directory.glob("*.deb")):
    name,version,arch,source = (field(path, k) for k in ("Package","Version","Architecture","Source"))
    if arch not in ("all","arm64"): raise RuntimeError("Unexpected architecture: "+arch)
    p={"file":path.name,"package":name,"version":version,"architecture":arch,"bytes":path.stat().st_size,"sha256":digest(path)}
    if name == "codium":
        p.update({"source_review":"VSCodium, Code-OSS, Electron and embedded component obligations require separate verification","upstream":"https://github.com/VSCodium/vscodium"})
        packages.append(p)
        continue
    match=re.fullmatch(r"([a-z0-9][a-z0-9+.-]*)(?: \(([^()]+)\))?",source or name)
    if not match: raise RuntimeError("Unexpected Source field: "+source)
    source_name=match.group(1)
    source_version=match.group(2) or re.sub(r"\+b\d+$","",version)
    key=source_name+"="+source_version
    p["source"]=key;packages.append(p)
    if key in sources: continue
    result=subprocess.run(["apt-get","--print-uris","--download-only","source",key],capture_output=True,text=True)
    archives=[]
    for line in result.stdout.splitlines():
        m=re.match(r"^'([^']+)' (\S+) (\d+) (\S+)$",line)
        if not m: continue
        url,filename,size,checksum=m.groups()
        if urlsplit(url).hostname not in ("deb.debian.org","security.debian.org"): raise RuntimeError("Unexpected source origin")
        archives.append({"url":url.replace("http://","https://",1),"filename":filename,"bytes":int(size),"apt_checksum":checksum})
    sources[key]={"package":source_name,"version":source_version,"resolved":result.returncode==0 and bool(archives),"archives":archives,"error":result.stderr[-600:] if result.returncode else ""}
unique={a["url"]:a for s in sources.values() for a in s["archives"]}
inventory={"schema":1,"packages":packages,"sources":list(sources.values()),"source_archive_bytes":sum(a["bytes"] for a in unique.values()),"unresolved":[k for k,v in sources.items() if not v["resolved"]],"release_approved":False}
output.write_text(json.dumps(inventory,indent=2)+"\n")
print("DESKTOP_SOURCE_SUMMARY="+json.dumps({"binary_packages":len(packages),"debian_source_versions":len(sources),"unresolved":inventory["unresolved"],"source_archive_bytes":inventory["source_archive_bytes"],"binary_bytes":sum(p["bytes"] for p in packages),"release_approved":False}))
