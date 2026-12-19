// ─── Q0563: an engine restart the daemon link never saw (Android) ───
// The VpnService restarts dvpnd within seconds of a crash (kill switch + Always-on: block kept). The heartbeat
// asks every 10 s, and gRPC reconnects to the new engine on the same socket, so a restart between two beats
// raised no attach and no "heartbeat lost". A session that another process started (CLI, tile) and this app
// had not yet adopted left no stream to drop either. The screen stayed 'Not connected' over a held block, with
// no Restore network, until the next restart (rc.2 c2: 2 of 4). The engine's pid is its instance: when it
// changes, the app asks again once the new engine answers (adopt its session, else the leftover-block check,
// which shows 'Internet blocked by the kill switch' while the interface is held).
import { readdirSync, readFileSync } from 'node:fs';
import { log } from '../main/logger';

export const ENGINE_WATCH_MS = 2_000;
export const ENGINE_ANSWER_WAIT_MS = 30_000;
const ENGINE_ANSWER_STEP_MS = 500;
/** argv[0] of the engine: the bin/ link the service runs, or the library file itself. */
const ENGINE_NAMES = new Set(['sentinel-dvpnd', 'libdvpnd.so']);
/** A process that ended between the listing and the read: not an error. */
const GONE = new Set(['ENOENT', 'ESRCH']);

/** The pid of the running engine (`sentinel-dvpnd run …`), or null when none runs. Android shows this app only its own processes. */
export function enginePid(procRoot = '/proc'): number | null {
  let entries: string[];
  try {
    entries = readdirSync(procRoot);
  } catch (err) {
    log.warn('engine watch: could not list processes', { err: (err as Error).message });
    return null;
  }
  for (const d of entries) {
    if (!/^\d+$/.test(d)) continue;
    let argv: string[];
    try {
      argv = readFileSync(`${procRoot}/${d}/cmdline`, 'latin1').split('\0');
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code ?? '';
      if (!GONE.has(code)) log.debug('engine watch: unreadable process', { pid: d, code });
      continue;
    }
    const name = (argv[0] ?? '').split('/').pop() ?? '';
    if (ENGINE_NAMES.has(name) && argv[1] === 'run') return Number(d);
  }
  return null;
}

export interface EngineWatchDeps {
  /** The engine's pid now (null = none runs). */
  pid: () => number | null;
  /** Whether the engine answers a local call now. */
  answers: () => Promise<boolean>;
  /** Adopt a running session, else show a held block (the same as after an attach). */
  recheck: () => Promise<void>;
}

/** Starts the watch; returns its stop function. The first pid read is the baseline (no check for it). */
export function startEngineWatch(deps: EngineWatchDeps, everyMs = ENGINE_WATCH_MS, answerWaitMs = ENGINE_ANSWER_WAIT_MS): () => void {
  let last = deps.pid();
  let busy = false;
  const tick = async (): Promise<void> => {
    if (busy) return; // a change seen meanwhile is picked up on the next tick (last is not moved)
    const now = deps.pid();
    if (now === last) return;
    const before = last;
    last = now;
    if (now === null) return; // stopped or between runs: the check runs once a new engine runs
    busy = true;
    try {
      const deadline = Date.now() + answerWaitMs;
      while (!(await deps.answers())) {
        if (Date.now() >= deadline) {
          log.warn('engine watch: the new engine did not answer; the attach path takes over', { from: before, to: now });
          return;
        }
        await new Promise((r) => setTimeout(r, ENGINE_ANSWER_STEP_MS));
      }
      log.info('engine restarted: checking for its session or a held block (Q0563)', { from: before, to: now });
      await deps.recheck();
    } catch (err) {
      log.warn('engine watch: the check after an engine restart failed', { err: (err as Error).message });
    } finally {
      busy = false;
    }
  };
  const timer = setInterval(() => { void tick(); }, everyMs);
  timer.unref?.();
  return () => clearInterval(timer);
}
