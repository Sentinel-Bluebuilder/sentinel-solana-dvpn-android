// ─── Q0544 (DIR): an empty engine config on the phone is repaired on the SAME key, never by a reinstall ───
// A reinstall makes a new device key and strands the old key's deposits. The repair moves the empty file aside,
// runs `init` (it reuses <home>/keys), keeps the result only when the key equals the device record, and sets the
// kill switch off as a fresh install does (Q0507). A fake dvpnd stands in for `init`.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ rec: null as null | { device: string; home: string; owner: string; at: number } }));
vi.mock('../../../src/main/logger', () => ({ log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));
vi.mock('../../../src/main/android/android-bridge', () => ({ isAndroid: () => true, bridgeCall: vi.fn() }));
vi.mock('../../../src/main/store', () => ({ readJson: (name: string, fb: unknown) => (name === 'device.json' ? h.rec : fb), writeJson: vi.fn() }));

const { repairEmptyAndroidConfig } = await import('../../../src/main/daemon/manager');
const { readToml } = await import('../../../src/core/daemon/config');

const INIT = fs.readFileSync('tests/fixtures/dvpnd-client.android.config.toml', 'utf8');
const KEY = '4dhDQA1vPJRrRGe5F1wsGLZX32YBVVD7zdtJRcCDXiWM';
const OTHER = '5eR5wiuQEGVpMt8dUTNw4dEnx2WaF3DZorFgcRRPY1UJ';

/** A stand-in dvpnd: `init ... --home <dir>` writes the captured init config there and prints the given key. */
function fakeDvpnd(key: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'q0544-bin-'));
  const fixture = path.join(dir, 'init.toml');
  fs.writeFileSync(fixture, INIT);
  const exe = path.join(dir, 'dvpnd');
  fs.writeFileSync(exe, `#!/bin/sh\nhome=""\nwhile [ $# -gt 0 ]; do [ "$1" = "--home" ] && home="$2"; shift; done\ncp "${fixture}" "$home/config.toml"\necho '{"public_key":"${key}"}'\n`, { mode: 0o755 });
  return exe;
}

function emptyHome(): string {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'q0544-home-'));
  fs.writeFileSync(path.join(home, 'config.toml'), '');
  h.rec = { device: KEY, home, owner: 'Dhnn9NE5dq9FRNEyrq7ynS3d86T8crejGxybQu5JePWD', at: 1 };
  return home;
}
const cfg = (home: string): string => fs.readFileSync(path.join(home, 'config.toml'), 'utf8');
const asides = (home: string): string[] => fs.readdirSync(home).filter((f) => f.startsWith('config.toml.empty-'));

describe.skipIf(process.platform === 'win32')('Q0544 Android repair of an empty engine config', () => {
  beforeEach(() => { delete process.env.DVPND_BIN; });

  it('same key: the config is rewritten with the defaults, kill switch off, the empty file kept aside', async () => {
    const home = emptyHome();
    process.env.DVPND_BIN = fakeDvpnd(KEY);
    expect(await repairEmptyAndroidConfig()).toBe('repaired');
    expect(cfg(home).trim()).not.toBe('');
    expect(readToml(cfg(home), 'network', 'kill_switch')).toBe('off');
    expect(asides(home)).toHaveLength(1);
  });

  it('a different key is never kept: the empty file goes back, the app keeps saying it is empty', async () => {
    const home = emptyHome();
    process.env.DVPND_BIN = fakeDvpnd(OTHER);
    expect(await repairEmptyAndroidConfig()).toBe('failed');
    expect(cfg(home)).toBe('');
    expect(asides(home)).toHaveLength(0);
  });

  it('control: a config with content is left alone', async () => {
    const home = emptyHome();
    fs.writeFileSync(path.join(home, 'config.toml'), INIT);
    process.env.DVPND_BIN = fakeDvpnd(OTHER);
    expect(await repairEmptyAndroidConfig()).toBe('none');
    expect(cfg(home)).toBe(INIT);
  });
});
