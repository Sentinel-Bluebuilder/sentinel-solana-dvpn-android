// ─── Android platform layer: pure parts (no phone needed) ───
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { dnsModesFor, parseSettings, readToml, renderConfig, validateSettings, type DaemonSettings } from '../../../src/core/daemon/config';
import { androidReport, driverLines } from '../../../src/main/system/drivers';
import { isAndroid, abstractPath } from '../../../src/main/android/android-bridge';

describe('android drivers report', () => {
  it('is ok when every bundled program is linked', () => {
    const r = androidReport('/files/bin', () => true);
    expect(r.ok).toBe(true);
    expect(r.deps.map((d) => d.name)).toEqual(['wireguard', 'amneziawg', 'dvpnd', 'v2ray', 'xray', 'hysteria2', 'openvpn']);
    expect(driverLines(r).every((l) => l.startsWith('ok'))).toBe(true);
  });

  it('names the missing program and is not ok', () => {
    const r = androidReport('/files/bin', (p) => !p.endsWith('/xray'));
    expect(r.ok).toBe(false);
    const xray = r.deps.find((d) => d.name === 'xray');
    expect(xray?.status).toBe('missing');
    expect(driverLines(r).find((l) => l.includes('Xray'))).toMatch(/^miss/);
  });
});

// Captured from the API 34 emulator (`dvpnd init --role client`, Android build).
const AROOT = readFileSync('tests/fixtures/dvpnd-root.android.config.toml', 'utf8');
const ACLIENT = readFileSync('tests/fixtures/dvpnd-client.android.config.toml', 'utf8');

describe('android daemon config', () => {
  const live = parseSettings(AROOT, ACLIENT) as DaemonSettings;

  it('reads the Android defaults (dns backend vpn, prepay not set)', () => {
    expect(live.dnsMode).toBe('vpn');
    expect(live.prepayBytes).toBe('0');
    expect(live.prepaySeconds).toBe('0');
  });

  it('accepts the live config as it is, so one-flag `daemon set` works', () => {
    expect(() => validateSettings(live)).not.toThrow();
  });

  it('this phone offers only the VPN DNS (shared validation accepts every OS; the apply path checks)', () => {
    expect(dnsModesFor('android')).toEqual(['vpn', 'none']);
    expect(dnsModesFor('win32')).not.toContain('vpn');
  });

  it('the one cb33 config the phone writes carries no socket group and keeps vpn DNS', () => {
    const out = renderConfig(ACLIENT, { ...live, allowLan: true });
    expect(readToml(out, 'daemon', 'socket_group')).toBeNull();
    expect(readToml(out, 'network', 'allow_lan')).toBe(true);
    expect(readToml(out, 'network', 'dns_backend')).toBe('vpn');
  });

  it('still refuses a zero escrow', () => {
    expect(() => validateSettings({ ...live, escrow: '0' })).toThrow(/deposit must be a positive/);
  });
});

describe('android detection + bridge path', () => {
  const saved = process.env.DVPN_PLATFORM;
  afterEach(() => {
    if (saved === undefined) delete process.env.DVPN_PLATFORM;
    else process.env.DVPN_PLATFORM = saved;
  });

  it('is android only when the app says so (or Node is the Android build)', () => {
    delete process.env.DVPN_PLATFORM;
    expect(isAndroid()).toBe(process.platform === 'android');
    process.env.DVPN_PLATFORM = 'android';
    expect(isAndroid()).toBe(true);
  });

  it('dials the abstract namespace', () => {
    expect(abstractPath('ddv-app-1a2b')).toBe('\0ddv-app-1a2b');
  });
});

// ─── Per-app split tunnelling (split show / apps / set, Split screen) ───
import { validateSplit, validateRoutes, validRoute, splitGet, SPLIT_DESKTOP } from '../../../src/main/android/split-apps';
import { coverageCopy } from '../../../src/core/session/coverage';

describe('android split tunnelling', () => {
  it('normalises the package list (sorted, unique)', () => {
    expect(validateSplit('exclude', ['org.mozilla.firefox', 'com.android.chrome', 'org.mozilla.firefox']))
      .toEqual({ mode: 'exclude', packages: ['com.android.chrome', 'org.mozilla.firefox'], routeMode: 'all', routes: [] });
  });

  it('"all" carries no packages', () => {
    expect(validateSplit('all', ['com.android.chrome'])).toEqual({ mode: 'all', packages: [], routeMode: 'all', routes: [] });
  });

  it('refuses "only these apps" with no app (it would route every app)', () => {
    expect(() => validateSplit('include', [])).toThrow(/at least one app/);
  });

  it('refuses unknown modes and bad package names', () => {
    expect(() => validateSplit('some', [])).toThrow(/all, include, exclude/);
    expect(() => validateSplit('exclude', ['chrome'])).toThrow(/Not an Android package name: chrome/);
    expect(() => validateSplit('exclude', ['com.x;rm -rf'])).toThrow(/Not an Android package name/);
  });

  it('split by address: accepts IPs and networks, sorted and unique, comma or separate', () => {
    expect(validateRoutes('include', ['10.0.0.0/8,1.1.1.1', ' 2001:db8::/32 ', '1.1.1.1']))
      .toEqual({ routeMode: 'include', routes: ['1.1.1.1', '10.0.0.0/8', '2001:db8::/32'] });
    expect(validateRoutes('all', ['10.0.0.0/8'])).toEqual({ routeMode: 'all', routes: [] });
  });

  it('split by address: refuses junk, too-wide prefixes, empty include and unknown modes', () => {
    for (const bad of ['example.com', '10.0.0.0/33', '256.1.1.1', '1.2.3', '1.1.1.1/x', '1.1.1.1/8/8', '::1::2', "'; rm -rf /", '1.1.1.1\u0000']) expect(validRoute(bad)).toBe(false);
    expect(() => validateRoutes('exclude', ['example.com'])).toThrow(/Not an IP address or network/);
    expect(() => validateRoutes('include', [])).toThrow(/at least one address/);
    expect(() => validateRoutes('some', [])).toThrow(/all, include, exclude/);
    expect(() => validateRoutes('exclude', Array.from({ length: 201 }, (_, i) => `10.0.${Math.floor(i / 250)}.${i % 250}`))).toThrow(/At most 200/);
  });

  it('coverage copy says when only some addresses use the VPN', () => {
    const inc = coverageCopy('device', { scope: { place: 'this phone', split: { mode: 'all', count: 0, routeMode: 'include', routeCount: 2 } } });
    // shared copy (the Windows app coverage.ts deviceDetail)
    expect(inc.detail).toBe('Every app on this phone uses the VPN. Only the 2 addresses you chose go through it.');
    const exc = coverageCopy('device', { scope: { place: 'this phone', split: { mode: 'all', count: 0, routeMode: 'exclude', routeCount: 1 } } });
    expect(exc.detail).toBe('Every app on this phone uses the VPN. The address you chose goes direct.');
  });

  it('on the desktop, points at the proxy instead', async () => {
    const was = process.env.DVPN_PLATFORM;
    delete process.env.DVPN_PLATFORM;
    try {
      if (process.platform !== 'android') await expect(splitGet()).rejects.toThrow(SPLIT_DESKTOP());
    } finally {
      if (was !== undefined) process.env.DVPN_PLATFORM = was;
    }
  });
});

describe('split app icons (drawn by the app shell)', () => {
  it('keeps a small base64 PNG and drops anything else', async () => {
    const { iconOf } = await import('../../../src/main/android/split-apps');
    expect(iconOf('iVBORw0KGgoAAAANSUhEUg==')).toBe('iVBORw0KGgoAAAANSUhEUg==');
    for (const bad of ['', 'javascript:alert(1)', '<svg/>', 'iVBORw0KGgo"onerror', 'R0lGODlh', 42, null, 'iVBORw0KGgo' + 'A'.repeat(40_000)]) {
      expect(iconOf(bad)).toBeUndefined();
    }
  });
});
