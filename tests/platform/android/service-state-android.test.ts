// ─── The shared service-state contract on Android (the Windows app 7e1f303 rows 119-142, ported in rc.3) ───
// Android has no OS service: the VPN engine is the app's own process, run and restarted by the Kotlin side.
// So the facts never say "installed: false" (that sentence names a desktop install), the one button restarts
// the engine, and a (re)start opens the "starting" grace. Replaces tests/unit/service-link-state.test.ts here
// (PLATFORM-EXCEPTIONS.txt): that test pins the Windows pipe-bridge / sc query link.
import { describe, expect, it, vi } from 'vitest';

const bridge = vi.hoisted(() => ({ calls: [] as unknown[], answer: { ok: false, error: 'engine restart refused (test)' } as { ok: boolean; error?: string } }));
vi.mock('../../../src/main/android/android-bridge', () => ({
  isAndroid: () => true,
  bridgeCall: async (msg: unknown) => { bridge.calls.push(msg); return bridge.answer; },
}));
vi.mock('../../../src/main/store', () => ({ readJson: () => null, writeJson: () => undefined }));

const m = await import('../../../src/main/daemon/manager');

describe('service state on Android', () => {
  it('a restart in progress reads "restarting" (the transition probe), and the probe is read each time', () => {
    m.setTransitionProbe(() => true);
    expect(m.serviceNow().state).toBe('restarting');
    m.setTransitionProbe(() => false);
    expect(m.serviceNow().state).not.toBe('restarting');
  });

  it('never "not installed": a phone has no service install, so no Install the VPN service button', () => {
    const f = m.serviceFacts();
    expect(f.installed).toBeNull();
    expect(f.running).toBeNull();
    expect(m.serviceNow().state).not.toBe('not-installed');
    expect(m.serviceNow().action).not.toBe('install');
  });

  it('a throwing transition probe is logged and read as no transition (never crashes the state)', () => {
    m.setTransitionProbe(() => { throw new Error('probe broke (test)'); });
    expect(() => m.serviceNow()).not.toThrow();
    expect(m.serviceFacts().transition).toBe(false);
    m.setTransitionProbe(() => false);
  });

  it('withLinkWatch returns what the work returns, and the app is not stopping its link', async () => {
    await expect(m.withLinkWatch(async () => 42)).resolves.toBe(42);
    expect(m.linkStopping()).toBe(false);
    expect(m.serviceInstallRunning()).toBe(false);
  });

  it('the one button restarts the engine; a refused restart answers a code, not a raw error', async () => {
    const before = bridge.calls.length;
    const r = await m.fixService();
    expect(bridge.calls.slice(before)).toEqual([{ op: 'daemonRestart' }]);
    expect(r.ok).toBe(false);
    expect(r.code).toBe('service-start-failed');
    expect(r.error).toBe('engine restart refused (test)');
    expect(r.data?.did).toBe('restart');
  });

  it('after a restart was asked, a link that is down reads "starting" (no button), within the grace', () => {
    // fixService above ran restartAndroidDaemon, which notes the start first.
    const v = m.serviceNow();
    expect(v.state).toBe('starting');
    expect(v.action).toBeNull();
    expect(v.code).toBe('daemon-starting');
  });

  it('daemonInfo carries the same view every screen reads', () => {
    expect(m.daemonInfo().service?.state).toBe(m.serviceNow().state);
  });

  it('the doctor grant row uses the current Wallet button name (Set spending limit)', () => {
    const [g] = m.parseDoctorRows('[{"name":"grant","ok":false,"detail":"no grant"}]', { android: true });
    expect(g.detail).toMatch(/no spending limit yet/);
    expect(g.detail).toMatch(/Wallet → Set spending limit/);
    expect(g.detail).not.toMatch(/Update device setup|computer/);
  });
});
