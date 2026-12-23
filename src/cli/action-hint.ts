// ─── CLI next-step hint ───
// Errors carry the app's button label as `action` ("Open diagnostics"). On the command line there is
// nothing to open (TLX, Q0430 proof on 0.1.12), so the text output names the command to type instead.
// JSON output keeps the label unchanged for scripts that already read it.

const SCREEN_TO_COMMAND: Record<string, string> = {
  'Open diagnostics': 'devnet-dvpn daemon doctor',
  'Open settings': 'devnet-dvpn daemon settings',
  'Open Wallet': 'devnet-dvpn wallet show',
  'Check your deposits': 'devnet-dvpn agent status --json',
  'Restore network': 'devnet-dvpn daemon restore-network',
};

/** DVPN-WIN q0563f: the error text names the app's Restore network button; on the command line, name the command. */
export function cliMessage(message: string): string {
  // E-4: 'kill-switch-held' starts its sentence with "Press Restore network" (state.ts): the capital form too.
  return message.replace(/\b([Pp])ress Restore network\b/g, (_m, p: string) => `${p === 'P' ? 'Run' : 'run'} devnet-dvpn daemon restore-network`);
}

/** E-1: the spending approval or device limit is below the deposit (core/pricing/cost.ts fundingBlocker). */
export const RAISE_LIMIT_HINT = 'devnet-dvpn device setup --allowance <N> --yes (N = grant.allowance from "devnet-dvpn device show --json" divided by 1000000, plus the deposit, in tDVPN), then connect again';
const LIMIT_SHORT = /spending approval is lower than this deposit|spending limit is lower than this deposit/;

/** True when the error is the approval / limit shortfall (by text, or code 'spending-limit'). */
export function isLimitShort(message: string, code?: string | null): boolean {
  return code === 'spending-limit' || LIMIT_SHORT.test(message);
}

/** The hint line for an error's action, or null for none. */
export function cliActionHint(action: string | null | undefined, message: string): string | null {
  // Its app action is "Open Wallet" (a screen): the terminal fix is one command.
  if (LIMIT_SHORT.test(message)) return RAISE_LIMIT_HINT;
  if (!action) return null;
  // A missing driver names its own fix: the one command that installs it.
  if (/Repair drivers/.test(message)) return 'devnet-dvpn daemon repair-drivers --yes';
  return SCREEN_TO_COMMAND[action] ?? action;
}
