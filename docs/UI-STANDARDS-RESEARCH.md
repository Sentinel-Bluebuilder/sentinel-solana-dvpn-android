# UI standards research — Android, per page

What the leading VPN apps do **on Android**, page by page, the gaps on our Android pages, and
what we built. The Windows version (same loop, desktop apps) is the Windows app's
`Desktop/devnet-dvpn/docs/UI-STANDARDS-RESEARCH.md`; the shared control rules there apply here
too (radio groups for exclusive modes, checkboxes when a change needs Apply, one primary button
per view, plain words). Written 2026-10-22 (owner: "all of the other agents … meet the same
standards").

## The Android constraint that shapes both pages
Android lets **one** VPN app run at a time, and the strongest block is the system's own
**Always-on VPN + "Block connections without VPN"** (Settings → Network → VPN → app → gear).
An app cannot block traffic by itself while its VPN is down; IVPN removed its own kill switch for
this reason and now points to the system setting, and Proton's Android "advanced" kill switch
*is* that system setting. So the honest Android kill switch page = what our engine does while a
session lives (hold the VPN interface with no way out) + the system setting, shown as it is.

Sources: [IVPN: kill switch changes on Android](https://www.ivpn.net/blog/kill-switch-changes-ivpn-android/),
[Proton VPN kill switch](https://protonvpn.com/support/kill-switch/),
[Mullvad on Android (mirror of the app docs)](https://www.mintlify.com/mullvad/mullvadvpn-app/platforms/android),
[Mullvad kill switch (mirror)](https://mintlify.com/mullvad/mullvadvpn-app/security/kill-switch).

## Split tunnelling

### What others do (Android)
| App | Modes | Choosing | Addresses | Notes |
|---|---|---|---|---|
| Mullvad | exclude apps | list of installed apps under Settings → Advanced; off = every app uses the VPN | — | kill switch always on; split apps sit outside it |
| Proton VPN | **Include** or **Exclude** | app list | **IP addresses** too (Windows + Android; Mac apps only) | |
| NordVPN | per-app split tunnelling | app list | — | |
| ExpressVPN | per-app ("only these apps" / "all except") | app list | — | reviewers note its kill switch leaves split-out apps alone |
| IVPN | per-app; "bypass VPN for local networks" (2.4.0) | list shows **only user apps** (system apps can't be chosen — open feature request) | LAN bypass | |

Sources: [Proton Android](https://protonvpn.com/free-vpn/android),
[TechRadar: Proton on Android](https://www.techradar.com/vpn/vpn-services/proton-vpn-on-android-features-requirements-how-to-install),
[PC-Welt: Mullvad](https://www.pcwelt.de/article/1195685/mullvad-vpn-im-kurztest.html),
[IVPN Android issue #67](https://github.com/ivpn/android-app/issues/67),
[IVPN releases](https://www.ivpn.net/en/blog/categories/releases/page/2),
[vpnAlert: Android VPNs](https://vpnalert.com/best-virtual-private-network/android-devices/).

### Our engine on Android
`VpnService.Builder` allowed/disallowed apps + routes: **every protocol** (WireGuard, AmneziaWG,
OpenVPN, V2Ray, Xray, Hysteria2) honours apps and addresses — no "not applied" case like Windows.
This app is always outside the VPN (it pays nodes on the normal connection).

### Gaps found on our page (before 2026-10-22)
No app icons; chosen apps buried in a long list; Save with no "it applies on the next connect"
choice to apply now; no picture of where traffic really exits; no per-protocol statement.

### We will / built (8da9820)
1. Two radio groups — apps (All · Only these · All except these) and addresses — with **Current** pills. ✓
2. Real app list: launcher apps with their **own icons** (drawn by the shell, never fetched), search, chosen apps first, count; system apps with a launcher icon are listed (IVPN's gap). ✓
3. Address list (IPv4/IPv6/CIDR), validated; names refused with the reason (Android routes by address). ✓
4. **Sticky Apply bar**: Apply (not connected) / **Apply and reconnect** (same server, same basis) + Save only + Reset. ✓
5. **Live lanes** from the saved choice and the measured exits (in-tunnel probe = node, the phone's own IP = direct), including "This app, to pay nodes" and the LAN when allowed. ✓
6. Per-protocol table with logos ("Apps and addresses" on all six). ✓
7. Kill switch interplay stated in one line. ✓
8. CLI: `split show | apps | set … | routes …` (same words). ✓
Proof through the real UI on the emulator: open (U7).

## Kill switch

### What others do (Android)
| App | What the user gets | Blocked-state UI | LAN |
|---|---|---|---|
| Proton VPN | "advanced" kill switch = system Always-on + Block connections without VPN; not on Android ≤ 7 | guided to system settings | — |
| Mullvad | kill switch always on, no toggle; "Block connections without VPN" pointed to in system settings | "Blocking internet" state | local network sharing |
| IVPN | removed its own; system setting only (one VpnService at a time, OS may stop the service) | — | LAN bypass |
| NordVPN / ExpressVPN | kill switch via Android Always-on; ExpressVPN "Network Protection" | — | — |

### Ours
dvpnd `off` / `on` / `persist` + `allow_lan`. On: during a drop or a server switch the VPN
interface stays up with no route out (nothing leaks). Always (persist): also across app/phone
restarts until reconnect, disconnect or Restore network. Allow LAN: 10/8, 172.16/12, 192.168/16,
169.254/16, fe80::/10, fc00::/7 stay outside the VPN (= `RouteSplit.LAN`, guard test).

### Gaps found (before 2026-10-22)
Allow LAN was **stored and ignored** on Android (grid F16.5 red; fixed dvpnd 66c0714 + app
af6daaf); no "Blocking internet" state; Always had no confirm; the system setting was a link
with no state; no check.

### We will / built (8da9820)
1. Off / On / Always radios, Always asks first. ✓
2. Live state card from `ks-view` (Blocking internet + Restore network / On and watching / Ready / Off) and the 3-step picture with "You are here". ✓
3. Allow local network with the exact ranges it leaves out. ✓
4. **Android's own protection** read live (Always-on, Block connections without VPN: On/Off) + Open VPN settings. ✓
5. Per-protocol table with logos. ✓
6. Read-only **Check it** (engine rows `kill_switch`, `kill_switch_backend` = link to the VPN service, `privileges`). ✓
7. Drop tests on the emulator only (`edge.sh` protokill/svcrestart/nicflap/reboot, 0 leak samples), never a personal phone. Grid/edge evidence: `test-results/android/`.

## Every other page
Shared with the Windows app (same renderer): Connect "Coming back" amount, Servers protocol logos + Re-sort,
Plans one primary, Activity folding, Wallet "Ready to withdraw", Diagnostics plain names +
`data-check` (ported 929127c), Settings "Restore default settings" (293b7f8). Android-only
additions: 48 dp touch rows, phone-width grids, notification permission row in Settings,
"Open VPN settings". Every control → IPC → handler → CLI → Android suite: `docs/UI-CONTROLS.md`
(guard test `tests/unit/ui-controls.test.ts`).
