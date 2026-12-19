// ─── Android: the system took the VPN permission away (DvpnVpnService.onRevoke) ───
// Another VPN app took over, or the user turned this one off in system settings. That is a choice, not a
// crash: the session ends here, before the app closes the tunnel, so dvpnd never redials into the VPN the user
// just chose (DIR). No redial; the next Connect asks for the VPN permission again, as on first use.
import { log } from '../main/logger';
import { patch } from '../main/app-state';
import { viewFor } from '../core/session/state';
import { disconnect } from '../main/services/connection';

export const REVOKED_COPY = 'Android gave the VPN permission to another app (or it was turned off), so this session ended.';

let ending: Promise<void> | null = null;

/** Ends the session (Disconnect: dvpnd stops it and releases the tunnel) and says why. One at a time. */
export function onVpnRevoked(): Promise<void> {
  if (ending) return ending;
  ending = (async () => {
    log.warn('Android revoked the VPN permission; ending the session');
    try {
      const r = await disconnect();
      if (!r.ok) log.warn('ending the session after the VPN permission was revoked did not finish', { error: r.error, code: r.code });
    } catch (err) {
      log.error('ending the session after the VPN permission was revoked failed', err);
    }
    patch({ conn: viewFor('idle', REVOKED_COPY) });
  })().finally(() => { ending = null; });
  return ending;
}
