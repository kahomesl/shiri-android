#!/bin/bash
# JDK 21, Android SDK Platform and Build Tools (37 or 36).
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}}"
if [[ -d "$sdk/build-tools/37.0.0" ]]; then BUILD_TOOLS="${BUILD_TOOLS:-$sdk/build-tools/37.0.0}"; fi
for version in 37.0 37; do
  if [[ -f "$sdk/platforms/android-$version/android.jar" ]]; then ANDROID_JAR="${ANDROID_JAR:-$sdk/platforms/android-$version/android.jar}"; fi
done
tools="${BUILD_TOOLS:-$sdk/build-tools/36.0.0}"
jar="${ANDROID_JAR:-$sdk/platforms/android-36/android.jar}"
keys="${SHIRI_KEYS_DIR:-$HOME/.local/share/shiri-android}"
work="$(mktemp -d "${TMPDIR:-/tmp}/shiri-build.XXXXXXXX")"
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/assets" "$work/gen" "$work/classes" "$work/dex" releases
if [[ ! -d "$keys" ]]; then
  (umask 077
   mkdir -p "$keys"
   openssl rand -hex 32 > "$keys/pass"
   keytool -genkeypair -alias shiri -keystore "$keys/release.p12" -storepass:file "$keys/pass" -keyalg RSA -keysize 3072 -validity 15000 -dname 'CN=Shiri Local')
fi
# Generate the same lunar occurrences for widgets, even before the first app launch.
node -e "const d=require('./web/dates.js'); process.stdout.write(JSON.stringify(d.allFestivals.map(f=>(f.lunar||f.rule)?{...f,lunarDates:d.between(f,f.date,'2099-12-31')}:f)))" > "$work/assets/festivals.json"
node tools/widget-art.cjs "$work/assets/widgets"
# Make upstream icon notices available offline in Settings → About.
cp -R web "$work/web"
node -e 'const fs=require("node:fs"); console.log("\nconst brandNotices="+JSON.stringify(process.argv.slice(1).map(f=>fs.readFileSync(f,"utf8")).join("\n\n")))' docs/brands/* >> "$work/web/brands.js"
"$tools/aapt2" compile --dir android/res -o "$work/res.zip"
"$tools/aapt2" link -I "$jar" --manifest android/AndroidManifest.xml --java "$work/gen" -A "$work/web" -A "$work/assets" -o "$work/unsigned.apk" "$work/res.zip"
javac -encoding UTF-8 --release 11 -cp "$jar" -d "$work/classes" "$work/gen/cn/shiri/app/R.java" android/src/cn/shiri/app/*.java
"$tools/d8" --release --min-api 26 --lib "$jar" --output "$work/dex" "$work/classes/cn/shiri/app/"*.class
(cd "$work/dex" && zip -q "$work/unsigned.apk" classes.dex)
"$tools/zipalign" -f -p 4 "$work/unsigned.apk" "$work/aligned.apk"
version=$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' android/AndroidManifest.xml)
code=$(sed -n 's/.*android:versionCode="\([0-9]*\)".*/\1/p' android/AndroidManifest.xml)
apk="releases/拾日-$version.apk"
"$tools/apksigner" sign --ks "$keys/release.p12" --ks-pass "file:$keys/pass" --v4-signing-enabled false --out "$work/signed.apk" "$work/aligned.apk"
"$tools/apksigner" verify --verbose "$work/signed.apk"
cp "$work/signed.apk" "$apk"
"$tools/aapt2" dump permissions "$apk"
node - "$apk" "$version" "$code" <<'JS'
const fs=require('node:fs'), crypto=require('node:crypto')
const [file,version,code]=process.argv.slice(2)
const apk=fs.readFileSync(file)
const sha256=crypto.createHash('sha256').update(apk).digest('hex')
fs.writeFileSync('releases/latest.json', JSON.stringify({version,code:Number(code),size:apk.length,sha256})+'\n')
JS
ls -lh "$apk"
