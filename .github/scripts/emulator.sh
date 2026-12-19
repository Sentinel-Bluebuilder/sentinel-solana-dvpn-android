#!/bin/bash
# ─── On the emulator: install the app, start it, look at it ───
# With apk/old.apk: the old app first, then the old one over itself (the control), then the new one over it.
set -uo pipefail
P=network.sentinel.devnetdvpn; bad=0
since() { adb shell dumpsys package $P | grep -m1 firstInstallTime; }
start() { # start <label> <seconds>
  adb logcat -c
  adb shell am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n "$(adb shell cmd package resolve-activity --brief $P | tail -1 | tr -d '\r')" | grep -E 'Status|Activity|Error'
  sleep "$2"; adb logcat -d > "logcat-$1.txt"; adb exec-out screencap -p > "screen-$1.png"
  if adb shell pidof $P >/dev/null; then echo "$1: running"; else
    echo "$1: the app is not running"; bad=1; grep -E "$P|FATAL|DEBUG  *:|lowmemorykiller" "logcat-$1.txt" | tail -30; fi
  if grep -A6 'FATAL EXCEPTION' "logcat-$1.txt" | grep $P; then bad=1; fi
  # Close the permission question and the app, as a user would before an update.
  adb shell input keyevent BACK; sleep 2; adb shell am force-stop $P; sleep 2
}
ver() { adb shell dumpsys package $P | grep -m1 versionName; }
if [ -f apk/old.apk ]; then
  adb install apk/old.apk || exit 1; ver; first=$(since); start old 25
  adb install -r apk/old.apk || exit 1; ver; start control 25
fi
adb install -r apk/test-signed.apk || exit 1; ver
[ -z "${first:-}" ] || [ "$first" = "$(since)" ] || { echo 'not an update: the data was cleared'; exit 1; }
start new 40; start again 25
[ $bad = 0 ] && echo 'install and start: ok'
exit $bad
