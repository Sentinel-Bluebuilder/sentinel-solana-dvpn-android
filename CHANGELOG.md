# Changelog

## 0.3.1 - security fixes (2026-12-19)

- Server details are read only from the part the server signed.
- With "allow local network" on, a Wi-Fi can no longer take wide IPv6 ranges out of the VPN: only prefixes of /64 or longer count as local.
- The release build takes its signing key from the environment; without one it uses the debug key and says so.
- Connect on launch only picks servers in the cheapest price band. Favourites are still your choice.
- Commands that show or change secrets stay blocked in the in-app command line when flags come first.
- Text in exported history can no longer run as a spreadsheet formula.
- A server whose listed address is on your own computer or local network is never contacted.
- Electron 42.11.18 and patched libraries.
- The `sentinel-dvpnd` daemon is the same build as in 0.3.0 RC4.

## 0.1.4 - RC2 (2026-11-09)

- Built on the Sentinel Solana fork cut `final6.1` (`02b22fc`) with the RPC config fix (Q0478).
- Release APK `app-f61-0.1.4-release.apk` (arm64-v8a and x86_64).

## 0.1.x - RC1 (2026-11-08)

- First release candidate for Android, on fork cut `final6`.
