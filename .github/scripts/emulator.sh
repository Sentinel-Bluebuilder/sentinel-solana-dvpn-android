#!/bin/bash
# ─── On the emulator: install the app, start it, look at it ───
set -uo pipefail
P=network.sentinel.devnetdvpn
if [ -f apk/old.apk ]; then   # an update: the old app first, started once
  adb install apk/old.apk || exit 1
  adb shell dumpsys package $P | grep -m1 versionName
  adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null; sleep 25
  first=$(adb shell dumpsys package $P | grep -m1 firstInstallTime)
fi
adb install -r apk/test-signed.apk || exit 1
[ -z "${first:-}" ] || [ "$first" = "$(adb shell dumpsys package $P | grep -m1 firstInstallTime)" ] || { echo 'not an update: the data was cleared'; exit 1; }
adb shell dumpsys package $P | grep -m1 versionName
adb logcat -c; adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null; sleep 45
adb logcat -d > logcat.txt; adb exec-out screencap -p > screen.png
adb shell pidof $P >/dev/null || { echo 'the app is not running'; grep -E 'AndroidRuntime|FATAL' logcat.txt | tail -30; exit 1; }
if grep -A6 'FATAL EXCEPTION' logcat.txt | grep $P; then exit 1; fi
echo 'install and start: ok'
