#!/usr/bin/env bash
# Publishes a new Ardoise version.
#   ./scripts/release.sh 1.1.0 "Notes de version (Markdown)"
# Bumps the version, builds a signed APK, commits, tags, pushes, and creates the GitHub release
# (automatically with the `gh` CLI if installed, otherwise prints what to upload by hand).
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION="${1:-}"
NOTES="${2:-}"
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Usage: $0 X.Y.Z \"notes\""; exit 1; }
git rev-parse "v$VERSION" >/dev/null 2>&1 && { echo "Le tag v$VERSION existe déjà."; exit 1; }
grep -q '^ARDOISE_STORE_FILE=' ~/.gradle/gradle.properties 2>/dev/null || { echo "Clé de signature introuvable dans ~/.gradle/gradle.properties"; exit 1; }
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"

echo "▸ Version $VERSION"
CODE=$(python3 - "$VERSION" <<'PY'
import json, sys
p = 'app.json'
d = json.load(open(p))
e = d['expo']
e['version'] = sys.argv[1]
e['android']['versionCode'] = int(e['android'].get('versionCode', 0)) + 1
json.dump(d, open(p, 'w'), indent=2, ensure_ascii=False)
open(p, 'a').write('\n')
print(e['android']['versionCode'])
PY
)
echo "  versionCode $CODE"

echo "▸ Vérifications (TypeScript + lint)"
npx tsc --noEmit
npx expo lint >/dev/null

echo "▸ Génération du projet Android"
CI=1 npx expo prebuild --platform android --no-install >/dev/null

echo "▸ Compilation de l'APK (quelques minutes)"
(cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a --no-daemon -q)
APK_SRC=android/app/build/outputs/apk/release/app-release.apk

echo "▸ Vérification de la signature"
APKSIGNER=$(ls -d "$ANDROID_HOME"/build-tools/*/apksigner | sort -V | tail -1)
STORE=$(grep '^ARDOISE_STORE_FILE=' ~/.gradle/gradle.properties | cut -d= -f2-)
PASS=$(grep '^ARDOISE_STORE_PASSWORD=' ~/.gradle/gradle.properties | cut -d= -f2-)
WANT=$(keytool -list -keystore "$STORE" -storepass "$PASS" -alias ardoise 2>/dev/null | grep -o 'SHA-256.*' | sed 's/.*: //; s/://g' | tr 'A-F' 'a-f')
GOT=$("$APKSIGNER" verify --print-certs "$APK_SRC" 2>/dev/null | grep -m1 'SHA-256 digest' | sed 's/.*: //')
[[ -n "$WANT" && "$WANT" == "$GOT" ]] || { echo "L'APK n'est pas signé avec la clé Ardoise : abandon."; exit 1; }

mkdir -p dist
APK="dist/ardoise-$VERSION.apk"
cp "$APK_SRC" "$APK"
cp "$APK_SRC" ardoise-release.apk
echo "  $APK ($(du -h "$APK" | cut -f1))"

echo "▸ Git : commit, tag, push"
git add -A
git commit -q -m "Release v$VERSION"
git tag -a "v$VERSION" -m "Ardoise $VERSION"
if git remote get-url origin >/dev/null 2>&1; then
  git push -q origin HEAD
  git push -q origin "v$VERSION"
else
  echo "  (pas de remote « origin » : rien n'a été poussé)"
fi

if command -v gh >/dev/null 2>&1; then
  echo "▸ Release GitHub"
  gh release create "v$VERSION" "$APK" --title "Ardoise $VERSION" --notes "${NOTES:-Ardoise $VERSION}"
  echo "✓ Publiée. Les téléphones la verront au prochain contrôle."
else
  echo
  echo "✓ Prêt. Dernière étape à faire sur github.com (gh n'est pas installé) :"
  echo "  1. Ouvre https://github.com/Biskwuit/ardoise/releases/new?tag=v$VERSION"
  echo "  2. Titre : Ardoise $VERSION"
  echo "  3. Glisse le fichier : $(pwd)/$APK"
  echo "  4. Clique « Publish release »"
fi
