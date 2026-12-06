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
apt-get -y --download-only --no-install-recommends install "$@" /build-input/codium.deb
mkdir -p /usr/share/mightora-image
(cd /var/cache/apt/archives; find . -maxdepth 1 -name '*.deb' -type f -print0 | sort -z | xargs -0 -r sha256sum) > /usr/share/mightora-image/deb-sha256.txt
apt-get -y --no-download --no-install-recommends install "$@" /build-input/codium.deb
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
