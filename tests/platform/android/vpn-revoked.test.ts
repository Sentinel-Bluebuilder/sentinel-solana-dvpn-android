// ─── Android: a VPN permission revoke ends the session with plain words and never redials (DIR) ───
// Another VPN took over, or the user turned ours off in system settings: DvpnVpnService.onRevoke sends
// {"revoked":true} to the app's Node process, which runs Disconnect (dvpnd stops the session and releases the
// tunnel) and then says why. Before: the tun was closed under a live session and dvpnd's path watch could redial.
import fs from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ disconnect: vi.fn(async () => ({ ok: true })), patch: vi.fn() }));
vi.mock('../../../src/main/logger', () => ({ log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));
vi.mock('../../../src/main/services/connection', () => ({ disconnect: h.disconnect }));
vi.mock('../../../src/main/app-state', () => ({ patch: h.patch }));

const { onVpnRevoked, REVOKED_COPY } = await import('../../../src/android/revoked');

describe('VPN permission revoked (Android)', () => {
  beforeEach(() => { h.disconnect.mockClear(); h.patch.mockClear(); });

  it('ends the session through Disconnect, then shows Not connected with the reason', async () => {
    await onVpnRevoked();
    expect(h.disconnect).toHaveBeenCalledTimes(1);
    const view = h.patch.mock.calls.at(-1)?.[0]?.conn;
    expect(view).toMatchObject({ phase: 'idle', title: 'Not connected', canConnect: true, detail: REVOKED_COPY });
    expect(REVOKED_COPY).toBe('Android gave the VPN permission to another app (or it was turned off), so this session ended.');
  });

  it('a second revoke while the first is ending does not disconnect twice', async () => {
    await Promise.all([onVpnRevoked(), onVpnRevoked()]);
    expect(h.disconnect).toHaveBeenCalledTimes(1);
  });

  it('a failed Disconnect still says why (and is logged), never a redial', async () => {
    h.disconnect.mockImplementationOnce(async () => { throw new Error('daemon gone'); });
    await onVpnRevoked();
    expect(h.patch.mock.calls.at(-1)?.[0]?.conn.detail).toBe(REVOKED_COPY);
  });

  it('wiring: main.ts routes the line, NodeMain sends it, onRevoke asks before closing the tunnel', () => {
    expect(fs.readFileSync('src/android/main.ts', 'utf8')).toContain('else if (msg.revoked === true) void onVpnRevoked();');
    expect(fs.readFileSync('android/app/src/main/java/network/sentinel/devnetdvpn/node/NodeMain.kt', 'utf8')).toContain('fun revoked(): Boolean = send(JSONObject().put("revoked", true))');
    const svc = fs.readFileSync('android/app/src/main/java/network/sentinel/devnetdvpn/vpn/DvpnVpnService.kt', 'utf8');
    const start = svc.indexOf('override fun onRevoke()');
    const body = svc.slice(start, svc.indexOf('// ─── PlatformHost ───', start));
    expect(body.indexOf('main?.revoked()')).toBeGreaterThanOrEqual(0);
    expect(body.indexOf('main?.revoked()')).toBeLessThan(body.lastIndexOf('closeCurrent()'));
  });

  it('the service (the whole app engine) stays up after a revoke: no super.onRevoke(), whose default is stopSelf()', () => {
    // RC run 11-13: stopSelf() stopped Node and dvpnd mid-Disconnect and the screen stayed on "Disconnecting…".
    const svc = fs.readFileSync('android/app/src/main/java/network/sentinel/devnetdvpn/vpn/DvpnVpnService.kt', 'utf8');
    const start = svc.indexOf('override fun onRevoke()');
    const body = svc.slice(start, svc.indexOf('// ─── PlatformHost ───', start));
    expect(body).not.toContain('super.onRevoke()');
    // Only with no app process to tell is there nothing to keep alive.
    expect(body.indexOf('stopSelf()')).toBeGreaterThan(body.indexOf('if (!told)'));
    expect(body.indexOf('stopSelf()')).toBeLessThan(body.indexOf('} else {'));
  });

  it('a Connect after the revoke asks for the VPN permission again; a "no" is answered in plain words', async () => {
    const act = fs.readFileSync('android/app/src/main/java/network/sentinel/devnetdvpn/MainActivity.kt', 'utf8');
    const { IPC } = await import('../../../src/shared/ipc');
    expect(act).toContain(`const val CONNECT_CHANNEL = "${IPC.CONNECT}"`);
    expect(act).toContain('if (channel == CONNECT_CHANNEL && VpnService.prepare(this@MainActivity) != null) {');
    expect(act).toContain('startActivityForResult(consent, REQ_VPN_CONNECT)');
    expect(act).toContain('Not connected: Android needs your OK to run the VPN. Press Connect again and allow it.');
  });

  it('every tunnel takes the VPN back first (CLI, tile and Always-on reach establish without the screen)', () => {
    // RC run 11-13: after the revoke a CLI connect paid, then "the tunnel didn't come up" (establish() = null).
    const svc = fs.readFileSync('android/app/src/main/java/network/sentinel/devnetdvpn/vpn/DvpnVpnService.kt', 'utf8');
    const prep = svc.indexOf('if (prepare(this) != null) throw IllegalStateException("VPN permission is not granted")');
    expect(prep).toBeGreaterThan(0);
    expect(prep).toBeLessThan(svc.indexOf('val pfd = b.establish()'));
    // ...but never while the revoke is still ending its session (a racing redial must not take the VPN back).
    const guard = svc.indexOf('if (revoking) throw IllegalStateException(');
    expect(guard).toBeGreaterThan(0);
    expect(guard).toBeLessThan(prep);
    const start = svc.indexOf('override fun onRevoke()');
    const body = svc.slice(start, svc.indexOf('// ─── PlatformHost ───', start));
    expect(body.indexOf('revoking = true')).toBeLessThan(body.indexOf('main?.revoked()'));
    expect(body.indexOf('revoking = false')).toBeGreaterThan(body.lastIndexOf('closeCurrent()'));
  });
});
