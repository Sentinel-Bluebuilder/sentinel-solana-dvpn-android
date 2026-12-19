// ─── Words for a VPN service settings copy that cannot be used (Q0544), shared by the CLI and every screen ───
// DVPN-LINUX Q0544 UI arm: the Kill switch and Settings pages said "Install the service first" on an installed
// service whose copy was empty; the CLI already said what it is. One string, so both say the same.
// Android (DIR): phone words, naming the repair that really rewrites it here (repairEmptyAndroidConfig: same
// device key, at app start and first in Apply), never a reinstall (a new key strands the old key's deposits).

export const EMPTY_SETTINGS_COPY = 'The VPN settings file on this phone is empty (the phone stopped while it was being written), so settings cannot be changed here. Press Apply in the app, or close and reopen the app: it rewrites the file with the default settings on this phone\'s same VPN key, then set your choices again.';

/** Android (DIR): no Install service on a phone; the engine's settings file is made by device setup. */
export const MISSING_SETTINGS_COPY = 'The VPN engine settings aren\'t ready yet. Finish device setup first.';

/** The banner when the service settings can't be shown: an empty copy says so; otherwise not set up yet. */
export function unreadableSettingsCopy(empty: boolean | undefined): string {
  return empty ? EMPTY_SETTINGS_COPY : MISSING_SETTINGS_COPY;
}
