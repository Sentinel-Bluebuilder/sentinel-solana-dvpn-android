// ─── One plain error line (text) or one { ok:false } object (--json), for every way a command fails ───
// index.ts used it only inside the command's try. E-66 (macOS rc.3): `status` over SSH with the login Keychain locked
// printed "fatal: <stack>" because the key store threw outside it (the daemon link start, or a promise nobody awaited).
// The same formatting now covers those paths too.
import { log, redact } from '../main/logger';
import { daemonErrorCopy } from '../core/daemon/link-copy';
import { rpcUnavailableCopy } from '../core/chain/rpc';
import { cliActionHint, cliMessage } from './action-hint';

/** The service / RPC raw text replaced by the plain copy, as the command path always did. */
export function plainError(err: unknown, command: string): Error & { code?: string; action?: string | null } {
  let e = err instanceof Error ? err : new Error(String(err));
  const dc = (e as { code?: string }).code === 'tx-unknown' ? null : daemonErrorCopy(e.message); // its own warning stays
  if (dc) {
    log.warn('cli command failed in the VPN service', { command, err: e.message });
    e = Object.assign(new Error(dc.message), { code: dc.code, action: dc.action });
  }
  const rpc = dc ? null : rpcUnavailableCopy(e);
  if (rpc) {
    log.warn('cli command failed on every RPC endpoint', { command, err: e.message });
    e = Object.assign(new Error(rpc.message), { code: 'rpc-unavailable', action: rpc.action });
  }
  return e as Error & { code?: string; action?: string | null };
}

/** What to write: stdout for --json, stderr for text. Never a stack. */
export function errorOutput(err: unknown, json: boolean, command: string): { stream: 'stdout' | 'stderr'; text: string } {
  const e = plainError(err, command);
  if (json) return { stream: 'stdout', text: JSON.stringify({ ok: false, error: redact(e.message), code: e.code ?? null, action: e.action ?? null }) + '\n' };
  // Q0430 (the Linux app TLX 0.1.12): the action is the app's button label; on the command line, name the command to type.
  const hint = cliActionHint(e.action, e.message);
  return { stream: 'stderr', text: `Error: ${redact(cliMessage(e.message))}${hint ? `\n→ ${hint}` : ''}\n` };
}
