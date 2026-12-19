// ─── Q0544 on Android: an empty dvpnd config is empty, never "no settings"; writes are atomic ───
// (DVPN-LINUX: a spot preemption cut a root write in place; an Apply then rendered a whole config from nothing
// and `daemon set --kill-switch on` said 'Basis must be per_gb or per_hour.'.) Phone words.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({ home: '', repair: vi.fn(async () => 'none') }));
vi.mock('../../../src/main/logger', () => ({ log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));
vi.mock('../../../src/main/android/android-bridge', () => ({ isAndroid: () => true }));
vi.mock('../../../src/main/daemon/manager', () => ({
  DEFAULT_DAEMON_HOME: '/nonexistent', deviceRecord: () => ({ home: h.home }), daemonInfo: () => ({ reachable: true }),
  relinkDaemon: vi.fn(), restartAndroidDaemon: async () => ({ ok: true }), scriptPath: () => '', repairEmptyAndroidConfig: h.repair,
}));

const { getDaemonSettings, applyDaemonSettings, EMPTY_SETTINGS_COPY } = await import('../../../src/main/daemon/settings');
const { writeConfigAtomic } = await import('../../../src/main/daemon/atomic-write');
const { CONFIG_FILE } = await import('../../../src/core/daemon/layout');

const ROOT = fs.readFileSync('tests/fixtures/dvpnd-root.v2.config.toml', 'utf8');

describe('Q0544 on Android', () => {
  beforeEach(() => {
    h.home = fs.mkdtempSync(path.join(os.tmpdir(), 'q0544-'));
  });

  it('an empty config reads as empty (not "not readable as this user"), and Apply refuses it first with the shared words', async () => {
    fs.writeFileSync(path.join(h.home, CONFIG_FILE), '  \n');
    const s = getDaemonSettings();
    expect(s.readable).toBe(false);
    expect(s.empty).toBe(true);
    const r = await applyDaemonSettings({ killSwitch: 'persist' } as never);
    expect(r).toEqual({ ok: false, error: EMPTY_SETTINGS_COPY });
    expect(fs.readFileSync(path.join(h.home, CONFIG_FILE), 'utf8')).toBe('  \n'); // nothing rendered from nothing
  });

  it('phone words: no "computer", no desktop button, no reinstall (a new key strands deposits); names the same-key repair', () => {
    const desktop = fs.readFileSync('src/shared/settings-copy.ts', 'utf8'); // the Windows app 68ff53c: one string for the CLI and every screen
    expect(desktop).toContain(`export const EMPTY_SETTINGS_COPY = '${EMPTY_SETTINGS_COPY.replace(/'/g, "\\'")}';`);
    expect(EMPTY_SETTINGS_COPY).toMatch(/^The VPN settings file on this phone is empty/);
    expect(EMPTY_SETTINGS_COPY).not.toMatch(/computer|Install service|daemon install|[Rr]einstall/);
    expect(EMPTY_SETTINGS_COPY).toMatch(/same VPN key/);
  });

  it('phone words for a missing config too: device setup, no Install service (DIR)', async () => {
    const { unreadableSettingsCopy, MISSING_SETTINGS_COPY } = await import('../../../src/shared/settings-copy');
    expect(unreadableSettingsCopy(false)).toBe(MISSING_SETTINGS_COPY);
    expect(MISSING_SETTINGS_COPY).toMatch(/Finish device setup first/);
    for (const w of [EMPTY_SETTINGS_COPY, MISSING_SETTINGS_COPY]) expect(w).not.toMatch(/computer|Install service|daemon install|[Rr]einstall/);
  });

  it('control: a missing config is "missing", not empty', () => {
    const s = getDaemonSettings();
    expect(s.empty).toBeUndefined();
  });

  it('writes go through temp + fsync + rename: the file is whole and no .new is left', () => {
    const f = path.join(h.home, CONFIG_FILE);
    fs.writeFileSync(f, 'old');
    writeConfigAtomic(f, ROOT);
    expect(fs.readFileSync(f, 'utf8')).toBe(ROOT);
    expect(fs.existsSync(`${f}.new`)).toBe(false);
    const src = fs.readFileSync('src/main/daemon/settings.ts', 'utf8') + fs.readFileSync('src/main/daemon/manager.ts', 'utf8');
    // every in-place write of the live Android config goes through it
    expect(src).not.toMatch(/fs\.writeFileSync\(`\$\{file\}\.new`/);
    expect(src).not.toMatch(/fs\.writeFileSync\(target, patchToml/);
    expect(src).not.toMatch(/fs\.writeFileSync\(into, carrySettingsInto/);
  });
});

describe('Q0544 on Android: Apply repairs on the same key first', () => {
  it('an empty config repaired by Apply is then written with the chosen settings', async () => {
    h.home = fs.mkdtempSync(path.join(os.tmpdir(), 'q0544-'));
    const f = path.join(h.home, CONFIG_FILE);
    fs.writeFileSync(f, '');
    const INIT = fs.readFileSync('tests/fixtures/cb33-c0-config.toml', 'utf8'); // the one cb33 file (rpc + client keys)
    h.repair.mockImplementationOnce(async () => { fs.writeFileSync(f, INIT); return 'repaired'; });
    const cur = (await import('../../../src/core/daemon/config')).parseSettings(INIT, INIT);
    const r = await applyDaemonSettings({ ...cur, dnsMode: 'vpn', killSwitch: 'persist' } as never);
    expect(r).toEqual({ ok: true });
    expect(h.repair).toHaveBeenCalled();
    expect((await import('../../../src/core/daemon/config')).readToml(fs.readFileSync(f, 'utf8'), 'network', 'kill_switch')).toBe('persist');
  });
});
