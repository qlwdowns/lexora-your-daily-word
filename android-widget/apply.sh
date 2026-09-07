#!/usr/bin/env bash
# Applies the Lexora Android widget, theme and plugin registration to the
# Capacitor-generated android/ project. Safe to run repeatedly.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WIDGET_DIR="$ROOT/android-widget"
APP_MAIN="$ROOT/android/app/src/main"
JAVA_DIR="$APP_MAIN/java/com/lexora/app"
RES_DIR="$APP_MAIN/res"
MANIFEST="$APP_MAIN/AndroidManifest.xml"
PLUGINS_JSON="$APP_MAIN/assets/capacitor.plugins.json"

if [ ! -d "$APP_MAIN" ]; then
  echo "android/ project not found. Run: npx cap add android" >&2
  exit 1
fi

echo "==> Copying widget sources"
mkdir -p "$JAVA_DIR" "$RES_DIR/layout" "$RES_DIR/xml" "$RES_DIR/drawable" "$RES_DIR/values"
cp "$WIDGET_DIR/LexoraWidgetProvider.java" "$JAVA_DIR/LexoraWidgetProvider.java"
cp "$WIDGET_DIR/LexoraWidgetService.java" "$JAVA_DIR/LexoraWidgetService.java"
cp "$WIDGET_DIR/MainActivity.java" "$JAVA_DIR/MainActivity.java"
cp "$WIDGET_DIR/LexoraWidgetPlugin.java" "$JAVA_DIR/LexoraWidgetPlugin.java"
cp "$WIDGET_DIR/LexoraTtsPlugin.java" "$JAVA_DIR/LexoraTtsPlugin.java"
cp "$WIDGET_DIR/res/layout/"*.xml "$RES_DIR/layout/"
cp "$WIDGET_DIR/res/xml/"*.xml "$RES_DIR/xml/"
rm -f "$RES_DIR/drawable/splash.xml"  # avoid duplicate with Capacitor splash.png
# Do not install a custom window background here. On Android 8+ the launcher
# icon resolves to an adaptive-icon XML, which cannot safely be inflated from
# a <bitmap> window background and can crash MainActivity before the WebView
# is created. Capacitor's generated launch theme already provides a safe splash.
rm -f "$RES_DIR/drawable/lexora_splash.xml"
for drawable in "$WIDGET_DIR/res/drawable/"*.xml; do
  [ "$(basename "$drawable")" = "lexora_splash.xml" ] && continue
  cp "$drawable" "$RES_DIR/drawable/"
done
cp "$WIDGET_DIR/res/values/"*.xml "$RES_DIR/values/"

echo "==> Registering the widget bridge without modifying app startup"
python3 - "$PLUGINS_JSON" <<'PY'
import json
import sys

path = sys.argv[1]
with open(path, encoding="utf-8") as handle:
    plugins = json.load(handle)

classpath = "com.lexora.app.LexoraWidgetPlugin"
if not any(plugin.get("classpath") == classpath for plugin in plugins):
    plugins.append({"pkg": "lexora-widget", "classpath": classpath})

tts_classpath = "com.lexora.app.LexoraTtsPlugin"
if not any(plugin.get("classpath") == tts_classpath for plugin in plugins):
    plugins.append({"pkg": "lexora-tts", "classpath": tts_classpath})

with open(path, "w", encoding="utf-8") as handle:
    json.dump(plugins, handle, ensure_ascii=False, indent=2)
    handle.write("\n")
PY

echo "==> Applying Lexora launcher icon"
for d in mdpi hdpi xhdpi xxhdpi xxxhdpi; do
  mkdir -p "$RES_DIR/mipmap-$d"
  cp "$WIDGET_DIR/res/mipmap-$d/ic_launcher.png" "$RES_DIR/mipmap-$d/ic_launcher.png"
  cp "$WIDGET_DIR/res/mipmap-$d/ic_launcher_round.png" "$RES_DIR/mipmap-$d/ic_launcher_round.png"
  cp "$WIDGET_DIR/res/mipmap-$d/ic_launcher_foreground.png" "$RES_DIR/mipmap-$d/ic_launcher_foreground.png"
done
mkdir -p "$RES_DIR/mipmap-anydpi-v26"
cp "$WIDGET_DIR/res/mipmap-anydpi-v26/ic_launcher.xml" "$RES_DIR/mipmap-anydpi-v26/ic_launcher.xml"
cp "$WIDGET_DIR/res/mipmap-anydpi-v26/ic_launcher_round.xml" "$RES_DIR/mipmap-anydpi-v26/ic_launcher_round.xml"

echo "==> Registering widget in AndroidManifest.xml"
if grep -q "LexoraWidgetProvider" "$MANIFEST"; then
  echo "    already registered, skipping"
else
  python3 - "$MANIFEST" <<'PY'
import sys

path = sys.argv[1]
with open(path, encoding="utf-8") as handle:
    manifest = handle.read()

block = """
        <receiver
            android:name=".LexoraWidgetProvider"
            android:exported="false">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/lexora_widget_info" />
        </receiver>

        <service
            android:name=".LexoraWidgetService"
            android:permission="android.permission.BIND_REMOTEVIEWS"
            android:exported="false" />
"""

if "</application>" not in manifest:
    raise SystemExit("Unexpected AndroidManifest.xml: no </application> tag")

manifest = manifest.replace("</application>", block + "    </application>", 1)

with open(path, "w", encoding="utf-8") as handle:
    handle.write(manifest)
print("    widget receiver + service added")
PY
fi

echo "==> Declaring Android text-to-speech service discovery"
if ! grep -q "android.intent.action.TTS_SERVICE" "$MANIFEST"; then
  python3 - "$MANIFEST" <<'PY'
import sys

path = sys.argv[1]
with open(path, encoding="utf-8") as handle:
    manifest = handle.read()

queries = """
    <queries>
        <intent>
            <action android:name="android.intent.action.TTS_SERVICE" />
        </intent>
    </queries>
"""
manifest = manifest.replace("<application", queries + "\n    <application", 1)

with open(path, "w", encoding="utf-8") as handle:
    handle.write(manifest)
print("    TTS service discovery added")
PY
fi

echo "==> Keeping Capacitor's safe native launch theme"
STYLES="$RES_DIR/values/styles.xml"
if [ -f "$STYLES" ]; then
  python3 - "$STYLES" <<'PY'
import sys

path = sys.argv[1]
with open(path, encoding="utf-8") as handle:
    styles = handle.read()

styles = styles.replace(
    '        <item name="android:windowBackground">@drawable/lexora_splash</item>\n',
    '',
)

with open(path, "w", encoding="utf-8") as handle:
    handle.write(styles)
print("    unsafe custom window background removed")
PY
else
  echo "    styles.xml missing"
fi

echo "==> Done. The Lexora widget is ready to build."
