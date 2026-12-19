// ─── Q0507 (Android): a fresh install does not arm the kill switch (release blocker) ───
// dvpnd init writes kill_switch = 'on' and the first saved engine setting turns 'on' into 'persist', so a
// fresh phone ran the kill switch "On" without the user choosing it. A fresh home (nothing carried) gets
// 'off'; a home carried from an earlier install or a wallet switch keeps its value (negative control).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { killSwitchOffOnFreshHome } from '../../../src/main/daemon/manager';
import { readToml } from '../../../src/core/daemon/config';

const INIT = fs.readFileSync('tests/fixtures/dvpnd-client.android.config.toml', 'utf8');   // what dvpnd init writes on the phone

const home = (): string => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ddv-and-ks-'));
  fs.writeFileSync(path.join(d, 'config.toml'), INIT);
  return d;
};
const ks = (d: string): unknown => readToml(fs.readFileSync(path.join(d, 'config.toml'), 'utf8'), 'network', 'kill_switch');

describe('Q0507 Android kill switch default', () => {
  it('the captured init config is the case being fixed (kill_switch on)', () => {
    expect(readToml(INIT, 'network', 'kill_switch')).toBe('on');
  });

  it('a fresh home (nothing carried) gets off, nothing else changes', () => {
    const d = home();
    killSwitchOffOnFreshHome(d, null);
    expect(ks(d)).toBe('off');
    const after = fs.readFileSync(path.join(d, 'config.toml'), 'utf8');
    expect(readToml(after, 'network', 'dns_backend')).toBe(readToml(INIT, 'network', 'dns_backend'));
    expect(readToml(after, 'network', 'allow_lan')).toBe(readToml(INIT, 'network', 'allow_lan'));
  });

  it('a carried home keeps its kill switch (negative control)', () => {
    const d = home();
    killSwitchOffOnFreshHome(d, '/data/files/sentinel-dvpn/c0.prev-2026-11-12');
    expect(ks(d)).toBe('on');
  });

  it('a missing config logs and does not throw', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ddv-and-ks-'));
    expect(() => killSwitchOffOnFreshHome(d, null)).not.toThrow();
    expect(fs.existsSync(path.join(d, 'config.toml'))).toBe(false);
  });
});
