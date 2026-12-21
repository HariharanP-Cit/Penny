#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node independent/build.mjs
mkdir -p windows/build/windows
cp -R .local-build drizzle local.mjs windows/build/
cp windows/desktop.mjs windows/client.js windows/upstox.mjs windows/build/windows/
cd windows
if [ ! -e build/node.exe ]; then
 curl -fsSL https://nodejs.org/dist/v24.24.0/win-x64/node.exe -o build/node.exe
fi
echo "48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e  build/node.exe" | sha256sum -c -
curl -fsSL https://raw.githubusercontent.com/nodejs/node/v24.24.0/LICENSE -o build/NODE-LICENSE.txt
makensis -V2 launcher.nsi
makensis -V2 -DDAILY launcher.nsi
makensis -V2 setup.nsi
