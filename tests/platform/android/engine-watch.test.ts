// ─── Android Q0563: an engine restart between two heartbeats still brings the blocked view ───
// rc.2 c2 (always-on + kill switch, kill -9 dvpnd): the VpnService restarted dvpnd in ~4 s, gRPC reconnected on
// its own, and a session the CLI had just started was never adopted here, so the screen said 'Not connected'
// over a held block. The engine's pid changing is the signal; the check runs once the new engine answers.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/main/logger', () => ({ log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));

const { enginePid, startEngineWatch } = await import('../../../src/android/engine-watch');

describe('enginePid (Android /proc)', () => {
  let root = '';
  beforeEach(() => { root = fs.mkdtempSync(path.join(os.tmpdir(), 'proc-')); });
  afterEach(() => { fs.rmSync(root, { recursive: true, force: true }); });
  const proc = (pid: string, argv: string[]): void => {
    fs.mkdirSync(path.join(root, pid));
    fs.writeFileSync(path.join(root, pid, 'cmdline'), argv.join('\0') + '\0', 'latin1');
  };

  it('finds `sentinel-dvpnd run …`, never a one-shot `init` or the app itself', () => {
    proc('101', ['network.sentinel.devnetdvpn']);
    proc('102', ['/data/user/0/network.sentinel.devnetdvpn/files/bin/sentinel-dvpnd', 'init', '--role', 'client']);
    proc('103', ['/data/app/x/lib/x86_64/libnode-bin.so', 'main.js']);
    expect(enginePid(root)).toBeNull();
    proc('204', ['/data/user/0/network.sentinel.devnetdvpn/files/bin/sentinel-dvpnd', 'run', '--instance', 'c0']);
    expect(enginePid(root)).toBe(204);
  });

  it('a process that ended mid-listing is skipped; a missing /proc reads null', () => {
    fs.mkdirSync(path.join(root, '300')); // no cmdline: gone between readdir and read
    proc('301', ['/data/app/x/lib/arm64/libdvpnd.so', 'run', '--instance', 'c0']);
    expect(enginePid(root)).toBe(301);
    expect(enginePid(path.join(root, 'nope'))).toBeNull();
  });
});

describe('startEngineWatch', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('a new engine pid runs the check once the engine answers (the restart the heartbeat missed)', async () => {
    let pid: number | null = 10;
    let up = false;
    const recheck = vi.fn(async () => undefined);
    const stop = startEngineWatch({ pid: () => pid, answers: async () => up, recheck }, 2000, 30_000);
    await vi.advanceTimersByTimeAsync(4000);
    expect(recheck).not.toHaveBeenCalled(); // same engine: nothing to do
    pid = null; // killed
    await vi.advanceTimersByTimeAsync(2000);
    pid = 11; // restarted by the VpnService, not answering yet
    await vi.advanceTimersByTimeAsync(2000);
    expect(recheck).not.toHaveBeenCalled();
    up = true;
    await vi.advanceTimersByTimeAsync(1000);
    expect(recheck).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(recheck).toHaveBeenCalledTimes(1); // once per restart
    stop();
  });

  it('a restart faster than one tick (old pid → new pid directly) is still seen', async () => {
    let pid: number | null = 10;
    const recheck = vi.fn(async () => undefined);
    const stop = startEngineWatch({ pid: () => pid, answers: async () => true, recheck }, 2000);
    pid = 12;
    await vi.advanceTimersByTimeAsync(2000);
    expect(recheck).toHaveBeenCalledTimes(1);
    stop();
  });

  it('the first pid is the baseline: an engine already running at app start is not a restart', async () => {
    const recheck = vi.fn(async () => undefined);
    const stop = startEngineWatch({ pid: () => 10, answers: async () => true, recheck }, 2000);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(recheck).not.toHaveBeenCalled();
    stop();
  });

  it('an engine that never answers gives up without a check (the attach path takes over)', async () => {
    let pid: number | null = 10;
    const recheck = vi.fn(async () => undefined);
    const stop = startEngineWatch({ pid: () => pid, answers: async () => false, recheck }, 2000, 5000);
    pid = 11;
    await vi.advanceTimersByTimeAsync(10_000);
    expect(recheck).not.toHaveBeenCalled();
    stop();
  });

  it('a failing check is logged, and the next restart is checked again', async () => {
    let pid: number | null = 10;
    const recheck = vi.fn(async () => { throw new Error('list failed'); });
    const stop = startEngineWatch({ pid: () => pid, answers: async () => true, recheck }, 2000);
    pid = 11;
    await vi.advanceTimersByTimeAsync(2000);
    pid = 12;
    await vi.advanceTimersByTimeAsync(2000);
    expect(recheck).toHaveBeenCalledTimes(2);
    stop();
  });

  it('the Android main wires it after the scheduler and stops it on quit', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../../src/android/main.ts'), 'utf8');
    expect(src).toMatch(/stopEngineWatch = startEngineWatch\(\{[\s\S]*?pid: \(\) => enginePid\(\)[\s\S]*?checkLeftoverBlock\(\)/);
    expect(src.indexOf('startEngineWatch({')).toBeGreaterThan(src.indexOf('startScheduler();'));
    expect(src).toMatch(/stopScheduler\(\);\n\s+stopEngineWatch\(\);/);
  });
});
