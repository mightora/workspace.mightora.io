#!/bin/sh
# Runs inside an isolated temporary ARM64 Docker container, never on the host.
set -eu
export DEBIAN_FRONTEND=noninteractive DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
test "$(dpkg --print-architecture)" = arm64
test "$(cat /usr/lib/kw-distro)" = debian
test -x /usr/local/sbin/kw-init
test ! -e /usr/sbin/policy-rc.d
printf '#!/bin/sh\nexit 101\n' > /usr/sbin/policy-rc.d
chmod 755 /usr/sbin/policy-rc.d
# Resolve the signed archive once; record the exact downloaded packages before installation.
apt-get update
mkdir -p /usr/share/mightora-image
# APT passes absolute paths to the version-1 pre-install hook, before dpkg
# and docker-clean delete archives. Preserve each archive's SHA-256.
cat > /tmp/mightora-deb-hashes <<'EOF'
#!/bin/sh
set -eu
while IFS= read -r package; do
  test -f "$package"
  hash=$(sha256sum "$package" | cut -d' ' -f1)
  printf '%s  %s\n' "$hash" "$(basename "$package")"
done >> /usr/share/mightora-image/deb-sha256.txt
EOF
chmod 755 /tmp/mightora-deb-hashes
apt-get -y --no-install-recommends -o 'DPkg::Pre-Install-Pkgs::=/tmp/mightora-deb-hashes' install "$@" /build-input/codium_1.126.04524_arm64.deb
test -s /usr/share/mightora-image/deb-sha256.txt
sort -u /usr/share/mightora-image/deb-sha256.txt -o /usr/share/mightora-image/deb-sha256.txt
rm /tmp/mightora-deb-hashes
rm /usr/sbin/policy-rc.d
if test -f /build-input/dotnet.tar.gz; then
  mkdir -p /opt/dotnet
  tar -xzf /build-input/dotnet.tar.gz -C /opt/dotnet
  ln -s /opt/dotnet/dotnet /usr/bin/dotnet
  /usr/bin/dotnet --version
fi
dpkg --audit > /tmp/mightora-audit
test ! -s /tmp/mightora-audit
dpkg-query -W -f='${binary:Package}\t${Version}\t${Architecture}\t${source:Package}\t${source:Version}\n' | sort > /usr/share/mightora-image/packages.tsv
sha256sum /usr/share/mightora-image/packages.tsv | cut -d' ' -f1 > /usr/share/mightora-image/packages.sha256
cat /build-input/identity > /usr/share/mightora-image/recipe
printf 'debian-mightora-%s-%s\n' "$(cat /build-input/identity)" "$(cat /usr/share/mightora-image/packages.sha256)" > /usr/lib/kw-image
# No per-build machine identity or package download caches in the image.
: > /etc/machine-id
rm -f /var/lib/dbus/machine-id
rm -f /var/cache/apt/*.bin
apt-get clean
rm -rf /var/lib/apt/lists/* /root/.dotnet /root/.nuget
rm -f /tmp/mightora-audit
test -x /usr/bin/codium
test -x /usr/bin/Xvfb
test -x /usr/bin/xfce4-session
getent passwd user
test -u /usr/bin/sudo
