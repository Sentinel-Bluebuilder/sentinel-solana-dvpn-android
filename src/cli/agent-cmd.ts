// ─── `agent up | down | status`: the three commands an AI agent needs ───
// Thin on purpose: no new service code. `up` filters the probed node list (refreshNodes/nodeViews,
// as `nodes list` does), picks with pickQuickNode (as connect-on-launch does) and calls connect()
// exactly as `connect` does; `down` is `disconnect` + `settle run`; `status` reads what `status`
// reads. Every answer is ONE object with `next`: the exact command, or the funding, to do next.
// A failure carries its next command as `action`: index.ts prints it as the "→" hint and keeps it
// unchanged on the JSON error line (cliActionHint returns an unmapped action as is).
import { str, whole, flag, UsageError, type Args, requireValues } from './args';
import { confirm, disconnectCmd, type Cmd } from './commands';
import { within, internetProbe, STATUS_NET_BUDGET_MS, reconnectBlockedNext } from './status-cmd';
import { notKnownList, statusLeft } from './status-budget';
import { cliActionHint, isLimitShort } from './action-hint';
import { snapshot } from '../main/app-state';
import { runJobNow } from '../main/scheduler';
import { refreshWallet } from '../main/services/wallet';
import { refreshNodes, nodeViews } from '../main/services/nodes';
import { connect, adoptRunningSession, sessionStateUnknown, stopOtherConnect, connectRunningElsewhere, payerOf } from '../main/services/connection';
import { cancelRequested, clearConnecting, markConnecting, otherConnect } from '../main/services/connect-marker';
import { readSettlements, runSettlement, settleOwedRefund } from '../main/services/settlement';
import { markRefundOwed, refundOwedAt } from '../main/services/refund-owed';
import { refreshSubscriptions, roster } from '../main/services/plans';
import { daemonInfo, initDevice, deviceRecord } from '../main/daemon/manager';
import { rivalVpns } from '../main/system/tunnels';
import { getSettings } from '../main/system/settings';
import { serviceUsesTun } from '../main/daemon/settings';
import { loadHomeIp } from '../main/home-ip';
import { writeAgentMarker } from '../main/services/agent-marker';
import { ownerAddress, noWallet } from '../main/wallet/vault';
import { payerNote } from './payer';
import { keepPayerRead, payerWithin } from '../main/services/payer-read';
import { recentFailed, recordFailed, clearFailed, serverFailed, withoutFailed, skippedNote } from './last-failed';
import { exitIsDirect, stoppedReason, depositSafe, depositRows, depositNext, endKind, END_MESSAGE, endedElsewhere, ELSEWHERE_ALSO, ELSEWHERE_MESSAGE, NOT_THROUGH_NODE, SERVER_STOPPED_NEXT, SERVER_STOPPED_ALSO } from './server-stopped';
import { listHistory } from '../main/services/history';
import { costPreview, type Basis } from '../core/pricing/cost';
import { tdvpn, sol, toBaseUnits } from '../core/chain/amounts';
import { MODE_STREAM } from '../core/chain/idl';
import type { WalletStatus } from '../core/app/wallet-status';
import { daemonErrorCopy } from '../core/daemon/link-copy';
import { rpcUnavailableCopy } from '../core/chain/rpc';
import { PROTOCOLS } from '../shared/protocols';
import { pickQuickNode, cheapestBand } from '../shared/quick-pick';
import { isAndroid } from '../shared/is-android';
import type { LiveSession, NodeView, PendingSettlement } from '../shared/types';
import { PREFLIGHT_CODES, sessionWarningCopy } from '../core/session/state';
import { log } from '../main/logger';
import { getHost } from '../main/host';

// How the agent runs this CLI. macOS has /usr/local/bin/devnet-dvpn only after `daemon install`; before that
// the app's shim (Contents/Resources/bin/devnet-dvpn) can export its own path here (the testing team review).
const CLI = process.env.DVPN_CLI_NAME || 'devnet-dvpn';
const IP_WAIT_MS = 8000;
/** SOL a wallet needs before its first connect: the device top-up (0.005), the deposit account's rent and fees, with margin. */
export const AGENT_SOL_MIN = 20_000_000;

function fail(message: string, code: string, next: string): never {
  throw Object.assign(new Error(message), { code, action: next });
}

/** Why the plan cannot give a server now, null when the plan is not the reason. `down` = the servers its provider lists as
 *  not answering. Without this the refusal said "it does not match the filters" to a person who had set none. */
export function planRefusal(node: string | undefined, sub: { plan: string; subscription: string }, only: string[], down: Set<string>): { message: string; next: string } | null {
  const again = `${CLI} agent up${node ? ` --node ${node}` : ''} --plan ${sub.subscription} --yes again in a few minutes`;
  if (!node) return !only.length && down.size ? { message: 'This plan\'s provider reports that none of its servers answers right now; trying again in a few minutes can help. Nothing was paid.', next: again } : null;
  if (only.includes(node)) return null;
  return down.has(node)
    ? { message: `Node ${node} is not picked: this plan's provider reports that it does not answer right now; trying again in a few minutes can help. Nothing was paid.`, next: again }
    : { message: `Node ${node} is not picked: it is not on this plan. Nothing was paid.`, next: `${CLI} plans roster ${sub.plan} --json` };
}

/** The command that fixes a connect() failure, by its Result code. */
export const LIMIT_NEXT = `${CLI} device setup --allowance <N> --yes (N = grant.allowance from "devnet-dvpn device show --json" divided by 1000000, plus the deposit, in tDVPN), then ${CLI} agent up --yes`;

export function nextFor(code: string | undefined, platform: string = process.platform, refusal?: { action?: string | null; error?: string | null; open?: PendingSettlement | null }): string {
  // E-22 (a): a deposit open with this server beats every code's mapping (clock skew answered "unauthorized" after it opened).
  // A refused deposit is being closed already: the step is a new one, with its price shown first.
  if (refusal?.open && code !== 'deposit-refused') return openDepositNext(refusal.open, CUT_CODES.has(code ?? ''));
  // E-6: a 'preflight' refusal carries the app's button (Open settings / Open diagnostics / Repair drivers): its command.
  if (code === 'preflight' && refusal) {
    const hint = cliActionHint(refusal.action, refusal.error ?? '');
    if (hint && hint !== refusal.action) return `${hint}, then ${CLI} agent up --yes`;
  }
  if (code === 'no-wallet') return `${CLI} wallet create --keyfile <path> --yes, then fund the address it prints`;
  // Windows has no sudo: elevate.ts runs the step silently only with a full admin token, else ONE UAC prompt an
  // agent cannot answer; daemon-relogin = the service pipe does not accept this account yet (the testing team review).
  if (platform === 'win32' && code === 'daemon-relogin') return `${CLI} daemon install --yes once from an elevated shell or an administrator SSH login (the VPN service does not accept this account yet; a normal shell shows a UAC prompt an agent cannot answer), then ${CLI} agent up --yes`;
  if (platform === 'win32' && code === 'daemon-missing') return `${CLI} daemon install --yes from an elevated shell or an administrator SSH login (a normal shell shows a UAC prompt an agent cannot answer), then ${CLI} agent up --yes`;
  if (code === 'daemon-missing' || code === 'daemon-relogin') return `${CLI} daemon install --yes (administrator/root once: passwordless sudo, or a person types the password), then ${CLI} agent up --yes`;
  // core/session/state.ts: the server's protocol tool is not on this computer (the deposit is refunded by agent down --yes).
  // E-5: never a fixed protocol (V2Ray can be the missing one): `daemon drivers` lists what is ready here.
  if (code === 'protocol-missing') return `${CLI} daemon drivers (it lists the protocols ready on this computer), then ${CLI} agent up --protocol <a ready one> --yes; or ${CLI} daemon repair-drivers --yes`;
  if (code === 'no-device' || code === 'device-permission') return `${CLI} device setup --yes, then ${CLI} agent up --yes`;
  if (code === 'daemon-unavailable') return `${CLI} daemon doctor`;
  if (code === 'daemon-restarting') return `${CLI} agent up --yes again in a few seconds (the VPN service is restarting); if it keeps failing, ${CLI} daemon doctor`;
  // A server test holds the VPN service (connection.ts, connect-5e 2d1cd05).
  if (code === 'test-running') return `${CLI} test stop, then ${CLI} agent up --yes`;
  // E-1: the approval or device limit is below the deposit; its app action is a screen ("Open Wallet").
  if (code === 'spending-limit') return LIMIT_NEXT;
  if (code === 'rpc-busy') return `${CLI} agent up --yes again in a minute (the network was busy)`;
  if (code === 'chain-unreachable') return `${CLI} agent up --yes again in a minute (the Solana network could not be reached)`;
  // CODE-AUDIT U-13 / E3 / E12 (connection.ts): refused before paying; the next try reads the price fresh (--max-price still caps it).
  if (code === 'price-changed' || code === 'deposit-unusable' || code === 'deposits-unread') return `${CLI} agent up --yes again (nothing was paid; it reads the price fresh)`;
  if (code === 'preflight' && refusal?.action === 'Pick another server') return PICK_OTHER;
  // E-22 (b): preflight's clock-skew (engine 24339afa, before any deposit): the minutes come from its sentence.
  if (code === 'clock-skew') return CLOCK_NEXT(skewMinutes(refusal?.error));
  return (code && SWEEP1_NEXT[code]) ?? `${CLI} agent status`;
}

/**
 * E-18 (A): why there is no wallet, and the way back. A --keyfile / DVPN_KEYFILE wallet whose file is gone is
 * 'keyfile-missing' (vault noWallet, connect-5e a64b3a1e): restore the file, never `wallet create` (a new wallet
 * holds none of the funds). With no key file named but a device record on this computer, the wallet that set it
 * up is the one to import. Exported for tests.
 */
export function walletMissing(verb = 'agent up'): { message: string; code: 'no-wallet' | 'keyfile-missing'; next: string } {
  const w = noWallet();
  if (w.code === 'keyfile-missing') return { message: w.error, code: w.code, next: nextFor('keyfile-missing').replace('agent up', verb) };
  const rec = deviceRecord();
  if (rec?.owner) {
    return { message: 'No wallet.', code: 'no-wallet', next: `${CLI} wallet import <the key file of ${rec.owner}, the wallet that set up this computer's device>, then ${CLI} ${verb} --yes (a new wallet would not hold its funds)` };
  }
  return { message: 'No wallet.', code: 'no-wallet', next: nextFor('no-wallet') };
}

// ─── Sweep 1 (hub docs/AGENT-EDGE-MATRIX.md): a command for every connect() code, never an app screen ───
const AGAIN = (when: string): string => `${CLI} agent up --yes again ${when}`;
const PICK_OTHER = `${CLI} nodes list --online --json, then ${CLI} agent up --node <another server> --yes`;
const OTHER_PROTOCOL = `${CLI} daemon drivers (it lists the protocols ready on this computer), then ${CLI} agent up --protocol <another ready one> --yes`;
const NEW_DEPOSIT = `${CLI} agent down --yes, then ${CLI} agent up --yes (a new deposit)`;
const SET_RPC = `${CLI} daemon set --rpc <https url> --yes (the VPN service's Solana connection), then ${CLI} agent up --yes`;
/** It is not known whether a deposit was paid: look first. */
const LOOK_FIRST = `${CLI} agent status --json (it lists your open deposits), then `;
const SETUP = `${CLI} device setup --yes, then ${CLI} agent up --yes`;
/** E-22 (a): what an open deposit means for the next step. Per-hour bills until closed, so it is named first. */
/** The tunnel did not carry traffic: often a network that recognises the protocol and cuts it. */
const CUT_CODES: ReadonlySet<string> = new Set(['tunnel-failed', 'tunnel-dead', 'tunnel-mtu']);
/** The same suggestion for every protocol: some of the messages named another one, others did not. */
export function withProtocolHint(message: string, code: string | undefined): string {
  if (!CUT_CODES.has(code ?? '') || /another protocol|with V2Ray or Xray/i.test(message)) return message;
  return `${message.trimEnd()} Another protocol may work in this network.`;
}
export function openDepositNext(d: PendingSettlement, cut = false): string {
  const perHour = d.mode === MODE_STREAM;
  const refund = d.status === 'closing' && d.readyAt ? `refunds the unused part after ${new Date(d.readyAt * 1000).toISOString()}` : perHour ? 'refunds the unused part at once (per hour: it bills until closed)' : 'refunds the unused part 2 h after it starts the close (per GB)';
  const pick = cut
    ? `${CLI} agent up --protocol <another protocol> --yes tries one this network may let through (${CLI} daemon drivers lists the ready ones)`
    : `${CLI} agent up --yes picks another node (this server is skipped)`;
  return `a deposit of ${tdvpn(d.escrow)} tDVPN is open with this server (${d.channel}): ${pick}, or ${CLI} agent down --yes closes it and ${refund}`;
}
/** E-22 (a): after a failed start, the deposit (if any) open with that server. Never throws: on a failed read, null. */
async function openDepositOn(node: string, code: string | undefined): Promise<PendingSettlement | null> {
  if (code && (PREFLIGHT_CODES as readonly string[]).includes(code)) return null; // refused before paying
  try {
    const rows = await within(readSettlements(), STATUS_NET_BUDGET_MS, 'reading deposits after a failed connect');
    return rows?.find((x) => x.node === node && (x.status === 'open' || x.status === 'in-use' || x.status === 'closing' || x.status === 'ready')) ?? null;
  } catch (err) {
    log.warn(`agent up: could not read deposits after a failed connect: ${(err as Error).message}`);
    return null;
  }
}
/** E-22 (b): the clock, never device setup. Minutes from the engine's error text when it names them. */
export function CLOCK_NEXT(minutes: number | null): string {
  return `set this computer's clock to the right time (${minutes ? `it is off by about ${minutes} minutes` : 'it is off'}), then ${CLI} agent up --yes`;
}
/** "off by about 7 minutes" / "7 min" in the engine's sentence, else null. */
export function skewMinutes(error: string | null | undefined): number | null {
  const m = /(\d+)\s*min/i.exec(error ?? '');
  return m ? Number(m[1]) : null;
}
/** Exported for the no-dead-end test. Codes left out on purpose (agent status is the honest answer): SWEEP1_GENERIC. */
export const SWEEP1_NEXT: Record<string, string> = {
  'not-confirmed': `${CLI} agent up --yes (add --yes: nothing is paid without it)`,
  busy: AGAIN('in a few seconds (another connect was running)'),
  'wallet-switch-needed': `load the key file of the wallet named in "error", or ${CLI} device switch --yes (sets this computer up for the loaded wallet; the other wallet's deposits stay refundable)`,
  'keyfile-missing': `restore the key file named in "error" from your backup (it is the only key to this wallet), then ${CLI} agent up --yes`,
  'plan-limit': `${CLI} agent up --plan <subscription> --node <a server you already use> --yes`,
  'network-mismatch': `${CLI} daemon install --yes (administrator once: it installs the service for this network), then ${CLI} agent up --yes`,
  'session-active': `${CLI} agent down --yes, then ${CLI} agent up --yes`,
  'node-gone': PICK_OTHER, 'node-stale': PICK_OTHER, 'node-offline': PICK_OTHER, 'node-identity': PICK_OTHER, 'node-ledger': PICK_OTHER,
  'protocol-blocked': OTHER_PROTOCOL,
  'driver-missing': `${CLI} daemon repair-drivers --yes, then ${CLI} agent up --yes`,
  'basis-unavailable': `${CLI} agent up --basis <the other one: per_gb or per_hour> --yes`,
  'not-enough-tdvpn': `send tDVPN to the wallet address (${CLI} agent status shows it), then ${CLI} agent up --yes`,
  'device-sol': SETUP, 'ticket-other-owner': SETUP, 'approval-revoked': SETUP,
  // E-22: under clock skew the server answered unauthorized while the device was fine (a deposit had opened).
  unauthorized: `${CLI} device show --json: if the grant is there and not revoked, set this computer's clock to the right time (a wrong clock makes the server refuse), then ${CLI} agent up --yes; otherwise ${SETUP}`,  'kill-switch-held': `${CLI} daemon restore-network, then ${CLI} agent up --yes`,
  'switch-reconnecting': `${CLI} agent status until "connected" is true, or ${CLI} agent down --yes first`,
  'switch-offline': AGAIN('in a moment'),
  cancelled: AGAIN('(it was stopped before it finished)'),
  'waiting-for-network': AGAIN('in a minute (this computer has no network yet)'),
  'service-stopped-connecting': `${CLI} quality ip; if it shows no address, ${CLI} daemon restore-network; then ${CLI} agent up --yes`,
  'node-price': NEW_DEPOSIT, credit_exhausted: NEW_DEPOSIT, lease_insufficient: NEW_DEPOSIT, voucher_exceeds_escrow: NEW_DEPOSIT, voucher_signature_invalid: NEW_DEPOSIT,
  'node-error': AGAIN('in a minute'),
  'kill-switch-failed': `${CLI} agent up --yes again, or ${CLI} daemon set --kill-switch off --yes`,
  preflight: `read "error": it names what to change (nothing was paid), then ${CLI} agent up --yes`,
  'tunnel-failed': OTHER_PROTOCOL, 'tunnel-dead': OTHER_PROTOCOL, 'tunnel-mtu': OTHER_PROTOCOL, 'port-in-use': OTHER_PROTOCOL,
  'tunnel-closing': AGAIN('in a few seconds'),
  'dns-apply': `${CLI} daemon set --dns-mode none --yes (the VPN's DNS off), then ${CLI} agent up --yes`,
  'deposit-refused': `${CLI} agent up (it shows the price of a new deposit), then ${CLI} agent up --yes to pay it`,
  'chain-behind': AGAIN('in a moment (the same deposit is used)'), 'rpc-wrong-network': SET_RPC,
  'deposit-pending': AGAIN('in a few minutes (it never pays twice)'),
  'rpc-network': `${LOOK_FIRST}${SET_RPC}`, 'rpc-quota': SET_RPC,
  'rpc-timeout': `${LOOK_FIRST}${AGAIN('in a minute')}; if it keeps failing, ${SET_RPC}`,
  timeout: AGAIN('in a moment'), 'payment-unknown': `${LOOK_FIRST}${AGAIN('in a moment')}`,
  'chain-encoding': `${CLI} agent up --basis per_hour --yes (pay per hour instead)`,
  peer_limit_reached: PICK_OTHER, terms_rejected: PICK_OTHER,
  subscription_invalid: `${CLI} plans subscriptions, then ${CLI} agent up --plan <an active one> --yes, or ${CLI} agent up --yes without --plan`,
  ticket_request_stale: AGAIN('in a moment'), ticket_invalid: AGAIN('in a moment'), channel_node_reopened: AGAIN('in a moment'),
  provider_unreachable: AGAIN('in a minute (the plan provider did not answer)'),
  'cannot cover the prepay': `${CLI} agent up --units <more> --yes (a deposit large enough for the server's minimum)`,
  rate_limited: AGAIN('in a minute'),
  mode_not_voucher: `${CLI} agent up --basis per_hour --yes`, mode_not_stream: `${CLI} agent up --basis per_gb --yes`,
  'stop-failed': `${CLI} daemon doctor, then ${CLI} agent up --yes`,
  'dns-revert-failed': `${CLI} daemon restore-network`, 'tunnel-left': `${CLI} daemon restore-network`,
};
/** agent status IS the answer for these: nothing more specific is known. */
export const SWEEP1_GENERIC: readonly string[] = ['unknown', 'connect-failed', 'unsupported'];

export interface AgentInputs { basis: Basis; units: number; protocol?: string; country?: string; maxPrice?: string; plan?: string; node?: string }

/** Every flag checked before anything runs (a bad value is a usage error, exit 3). */
export function agentInputs(a: Args, d: { basis: string; gb: number; hours: number }): AgentInputs {
  // E-21 (money): an empty --plan meant a paid deposit; every filter given empty is a usage error before anything runs.
  requireValues(a, ['plan', 'node', 'country', 'protocol', 'max-price', 'basis', 'units']);
  const basis = str(a, 'basis', d.basis);
  if (basis !== 'per_gb' && basis !== 'per_hour') throw new UsageError('--basis must be per_gb or per_hour');
  const units = whole(a, 'units', basis === 'per_gb' ? d.gb : d.hours, 1, 1000);
  const p = str(a, 'protocol')?.toLowerCase();
  if (p && p !== 'any' && !(PROTOCOLS as readonly string[]).includes(p)) throw new UsageError(`--protocol must be any, ${PROTOCOLS.join(', ')}`);
  const country = str(a, 'country')?.toUpperCase();
  if (country && !/^[A-Z]{2}$/.test(country)) throw new UsageError('--country must be a two-letter country code, e.g. DE');
  const mp = str(a, 'max-price');
  let maxPrice: string | undefined;
  if (mp !== undefined) {
    try { maxPrice = toBaseUnits(mp); } catch (err) { throw new UsageError(`--max-price: ${(err as Error).message}`); }
  }
  return { basis, units, protocol: p === 'any' ? undefined : p, country, maxPrice, plan: str(a, 'plan'), node: str(a, 'node') };
}

/**
 * E-8 (money): with no --max-price, lowest latency alone paid 50 tDVPN for 1 GB while servers at 0.002 answered.
 * Then the pick is among the cheapest band of the servers Connect accepts (deposit at most QUICK_PRICE_BAND times
 * the cheapest, as Quick connect, UI-195). --max-price is the agent's own cap; a plan pays nothing per server.
 * Exported for tests.
 */
export function pickPool(pool: NodeView[], inp: { maxPrice?: string; basis: Basis; units: number }, plan: boolean): NodeView[] {
  if (inp.maxPrice !== undefined || plan) return pool;
  return cheapestBand(pool.filter((n) => n.probe?.ok && n.listingFresh !== false), { basis: inp.basis, units: inp.units });
}

/** The plain filter before pickQuickNode. A plan session pays nothing per node, so `only` (its live roster) replaces the price rules. */
export function filterNodes(list: NodeView[], f: { basis: Basis; protocol?: string; country?: string; maxPrice?: string; only?: string[] }): NodeView[] {
  const price = (n: NodeView): bigint => BigInt((f.basis === 'per_gb' ? n.pricePerGb : n.pricePerHour) || '0');
  const out = list.filter((n) => (!f.protocol || n.protocolNames.includes(f.protocol))
    && (!f.country || n.countryCode === f.country)
    && (f.only ? f.only.includes(n.address) : price(n) > 0n && (!f.maxPrice || price(n) <= BigInt(f.maxPrice))));
  // dvpnd picks the service on a node that offers several: prefer nodes that offer only the asked protocol.
  const exact = f.protocol ? out.filter((n) => n.protocolNames.length === 1) : [];
  return exact.some((n) => n.probe?.ok) ? exact : out;
}

/**
 * Does the session carry the whole computer? A tunnel protocol (no SOCKS address) always does. V2Ray/Xray do
 * when their service config has tun = true (serviceUsesTun; a fresh Windows/macOS install, manager.ts
 * wholeDeviceByDefault). Android carries every app (app-state.ts). Exported for tests.
 */
export function sessionWholeDevice(live: LiveSession, usesTun: (service: string) => boolean = serviceUsesTun): boolean {
  return !live.proxyEndpoint || isAndroid() || usesTun(live.service);
}

/**
 * The one-line answer for a live session. `directIp` is this computer's own address, never the node's: in
 * whole-device mode a direct check now exits by the node too (Windows rc2, V2Ray: direct = viaSocks = node),
 * so it is the address read before the connect (home-ip.json), or null.
 */
export function upAnswer(live: LiveSession, country: string | null, deposit: unknown, ip: { ip: string; directIp?: string | null; viaProxy?: boolean } | null, home: string | null, wholeDevice = !live.proxyEndpoint): Record<string, unknown> {
  const socks = live.proxyEndpoint && !isAndroid() ? `socks5h://${live.proxyEndpoint}` : null;
  const measured = !wholeDevice && ip?.viaProxy ? ip.directIp ?? null : null;
  // E-27: the wallet that paid (from the deposit account), and whether it is the loaded one.
  const payer = live.payer ?? null;
  const loaded = ownerAddress();
  return {
    ok: true, connected: true, session: live.id, node: live.node, protocol: live.service, country,
    exitIp: ip?.ip ?? null, directIp: measured ?? home, wholeDevice, socks, channel: live.channel || null, deposit,
    payer, payerIsLoaded: payer && loaded ? payer === loaded : null, payerNote: payerNote(payer, loaded),
    // E-38: `next` is one plain command (a runner refuses prose with shell characters); what the session means is in `note`.
    next: `${CLI} agent down --yes`,
    note: wholeDevice
      ? `the whole computer goes through the node${socks ? ` (${socks} works too)` : ''}; when done: ${CLI} agent down --yes`
      : `send traffic through ${socks} (e.g. curl --proxy ${socks} https://api.ipify.org); only apps that use it go through the node; when done: ${CLI} agent down --yes`,
  };
}

function human(r: Record<string, unknown>): string {
  return `Connected. Session ${r.session}  node ${r.node}  ${r.protocol}  ${r.country ?? ''}  exit IP ${r.exitIp ?? 'unknown'}${r.socks ? `  SOCKS ${r.socks}` : ''}${r.payerNote ? `\n${r.payerNote}` : ''}${r.skippedNote ? `\nNote: ${r.skippedNote}` : ''}${r.replacedNote ? `\nNote: ${r.replacedNote}` : ''}\nNext: ${r.next}${r.note ? `\n${r.note}` : ''}`;
}

/** This computer's own address as read before a connect (home-ip.json), or null. */
function homeIp(): string | null {
  loadHomeIp();
  return snapshot().homeIp;
}

async function exitIp(sid: string, waitMs = IP_WAIT_MS): Promise<{ ip: string; directIp?: string | null; viaProxy?: boolean } | null> {
  await within(runJobNow('ip'), waitMs, 'the exit IP check');
  const p = snapshot().publicIp;
  return p && p.sid === sid ? p : null;
}

// ─── agent up ───
/** From its first step an `agent up --yes` shows as a connect in progress, long before connect() marks itself, so that a
 *  Disconnect elsewhere finds it. A connect of another process (the window) keeps its own marker. */
function showConnecting(): { done: () => void } {
  const dir = markerDirOf();
  if (!dir || otherConnect(dir)) return { done: () => undefined };
  markConnecting(dir, 'agent up');
  return { done: () => clearConnecting(dir) };
}
function markerDirOf(): string | null {
  try {
    return getHost().dataDir;
  } catch (err) {
    log.warn(`agent up: no data dir, so another command cannot stop this connect: ${(err as Error).message}`);
    return null;
  }
}
/** Nothing is signed any more once `agent down` or Disconnect asked for a stop. connect() looks again before it pays. */
function stopIfAsked(): void {
  const dir = markerDirOf();
  if (dir && cancelRequested(dir)) fail('Connecting was stopped by a disconnect on this computer. Nothing was paid.', 'cancelled', nextFor('cancelled'));
}
const up: Cmd = async (a, o) => {
  const shown = flag(a, 'yes') ? showConnecting() : null; // a preview pays nothing
  try {
    await upOnce(a, o);
  } finally {
    shown?.done();
  }
};
const upOnce: Cmd = async (a, o) => {
  const s = getSettings();
  const inp = agentInputs(a, { basis: s.defaultBasis, gb: s.defaultGb, hours: s.defaultHours });
  const owner = ownerAddress();
  if (!owner) { const m = walletMissing(); fail(m.message, m.code, m.next); }
  // Idempotent: a live session that matches the request is answered, never paid for twice.
  await adoptRunningSession();
  const already = snapshot().session;
  // This process did not open the session, so nobody has read who paid for it: read beside the exit check.
  if (already?.channel && !already.payer) keepPayerRead(already.id, payerOf(already.channel, ownerAddress() ?? ''));
  // E-35: a session the server stopped serving still reads "live" for a while, with the direct address as its exit.
  // It is never reused: that server is skipped and the connect below switches away from it.
  const liveIp = already ? await exitIp(already.id) : null;
  const dead = !!already && exitIsDirect(liveIp, homeIp());
  if (already && !dead) {
    const countryOf = (): string | null => nodeViews().find((n) => n.address === already.node)?.countryCode ?? null;
    if (inp.country && !countryOf()) await refreshNodes({ probe: false });
    const liveCountry = countryOf();
    if (inp.node === already.node || ((!inp.node) && (!inp.protocol || already.service === inp.protocol) && (!inp.country || liveCountry === inp.country))) {
      const r = { ...upAnswer({ ...already, payer: already.payer ?? await payerWithin(already.id) }, liveCountry, null, liveIp, homeIp(), sessionWholeDevice(already)), reused: true };
      // The desktop app shows 'Agentic connection is on' while this marker names the live session (agent-marker.ts).
      writeAgentMarker({ session: already.id, node: already.node, protocol: already.service });
      o.print(human(r), r);
      return;
    }
    // A different server is asked for: below, through connect()'s switch path (it keeps a kill switch up between
    // the two sessions; disconnect + connect would release it and leak the real IP: the testing team, docs/agent-safety.md).
  }
  // First-run step `daemon init` (local, unelevated, no spend); connect() itself signs the spending permission.
  if (!daemonInfo().device) {
    const d = await initDevice(owner!);
    if (!d.ok) fail(d.error ?? 'Could not create the device key.', 'no-device', `${CLI} daemon doctor`);
  }
  let only: string[] | undefined;
  let planOf: { plan: string; subscription: string } | undefined;
  const down = new Set<string>();
  let subscription: { provider: string; subscription: string } | undefined;
  if (inp.plan) {
    const sub = (await refreshSubscriptions()).find((x) => x.address === inp.plan && x.active);
    if (!sub) fail(`You do not hold an active subscription ${inp.plan}.`, 'no-subscription', `${CLI} plans list, then ${CLI} plans subscribe <plan> --yes`);
    subscription = { provider: sub!.provider, subscription: sub!.address };
    planOf = { plan: sub!.plan, subscription: sub!.address };
    const rows = await roster(sub!.provider, sub!.plan);
    for (const r of rows) if (!r.live) down.add(r.node);
    only = rows.filter((r) => r.live).map((r) => r.node);
  }
  const [wallet] = await Promise.all([refreshWallet(), refreshNodes({ probe: true })]);
  // A switch never re-picks the live server (Q0559: re-picking the same server can fail late and lift the kill switch).
  const pool = filterNodes(nodeViews(), { ...inp, only }).filter((n) => (!n.miscounted || n.address === inp.node) && (!already || n.address !== already.node));
  // The server that failed within 10 min is left out of the quick pick (never when --node names a server).
  const picked = inp.node ? null : withoutFailed(pickPool(pool, inp, !!subscription), recentFailed());
  const skipped = picked?.skipped ?? null;
  const node = inp.node ? pool.find((n) => n.address === inp.node && n.probe?.ok) ?? null : pickQuickNode(picked!.pool, null);
  const noPlan = !node && planOf && only ? planRefusal(inp.node, planOf, only, down) : null;
  if (noPlan) fail(noPlan.message, 'no-nodes', noPlan.next);
  if (!node) fail(inp.node ? `Node ${inp.node} is not online or does not match the filters.` : 'No online server matches these filters.', 'no-nodes', `${CLI} nodes list --online --json, then widen --protocol / --country / --max-price`);
  const c = costPreview(node!, inp.basis, inp.units);
  const deposit = subscription ? { plan: subscription.subscription, tdvpn: '0' } : { basis: inp.basis, units: inp.units, tdvpn: tdvpn(c.escrow), baseUnits: c.escrow };
  if (wallet && !subscription) {
    const short: string[] = [];
    if (!wallet.ready && wallet.ownerLamports < AGENT_SOL_MIN) short.push(`${sol(AGENT_SOL_MIN)} SOL`);
    if (BigInt(wallet.ownerTdvpn) + BigInt(wallet.userBalance) < BigInt(c.escrow)) short.push(`${tdvpn(c.escrow)} tDVPN`);
    if (short.length) fail(`Not enough funds for this deposit (${tdvpn(c.escrow)} tDVPN).`, 'not-funded', `send at least ${short.join(' and ')} to ${owner}, then ${CLI} agent up --yes`);
  }
  confirm(a, o, (skipped ? `${skippedNote(skipped)}. ` : '') + (already ? `Switch from ${already.node}. ` : '') + (subscription
    ? `Connect to ${node!.address} (${node!.countryCode}) using plan subscription ${subscription.subscription} (no deposit).`
    : `Connect to ${node!.address} (${node!.countryCode}, ${node!.protocolNames.join(',')}): deposit up to ${c.escrowText} (${inp.units} ${inp.basis === 'per_gb' ? 'GB' : 'h'}), unused part refunded.`), { node: node!.address, deposit, switchFrom: already?.node ?? null, ...(skipped ? { skipped } : {}) });
  const rivals = await rivalVpns();
  if (rivals.length) process.stderr.write(`Warning: another VPN is on (${rivals.join(', ')}). Turn it off first: two VPNs fight over the same traffic.\n`);
  // M13: an agent that reconnected out of a held block is told so (connect() itself refuses a block it cannot lift).
  const blockedBefore = !already && await noInternet();
  stopIfAsked();
  const r = await connect({ node: node!.address, basis: inp.basis, units: inp.units, confirmed: true, subscription, ...(already ? { switch: true } : {}), ...(subscription ? {} : { shownEscrow: c.escrow }) });
  // 'preflight' carries the same shortfall by text (cost.ts fundingBlocker).
  if (!r.ok) {
    if (serverFailed(r.code)) recordFailed(node!.address, r.code!);
    const open = subscription ? null : await openDepositOn(node!.address, r.code);
    // E-37: a failure after the deposit is the server's refusal, not "unknown"; that server is skipped next time.
    const generic = !r.code || r.code === 'unknown' || r.code === 'connect-failed';
    if (open && generic) recordFailed(node!.address, 'node-refused');
    fail(withProtocolHint(r.error ?? 'Connect failed.', r.code), open && generic ? 'node-refused' : r.code ?? 'connect-failed', nextFor(isLimitShort(r.error ?? '', r.code) ? 'spending-limit' : r.code, process.platform, { action: (r as { action?: string }).action, error: r.error, open }));
  }
  const exit = await exitIp(r.data!.id); // the payer is read meanwhile
  const ans = upAnswer({ ...r.data!, payer: r.data!.payer ?? await payerWithin(r.data!.id) }, node!.countryCode, deposit, exit, homeIp(), sessionWholeDevice(r.data!));
  if (blockedBefore) ans.blockedBefore = true;
  if (dead) { ans.replaced = { node: already!.node, code: 'no-answer' }; ans.replacedNote = `The VPN session with ${already!.node} did not carry your traffic. Switched to ${r.data!.node}.`; }
  if (skipped) { ans.skipped = skipped; ans.skippedNote = skippedNote(skipped); }
  clearFailed();
  writeAgentMarker({ session: r.data!.id, node: r.data!.node, protocol: r.data!.service });
  o.print(human(ans), ans);
};

// ─── agent down ───
/** The plan's own wait for the chain. A read that takes longer counts as no answer. */
const DOWN_PLAN_MS = 30_000;

/** What `agent down` would do (exit 2). Settling signs transactions with the agent's key, so nothing runs without --yes. */
async function downPlan(a: Args, o: Parameters<Cmd>[1], live: LiveSession | null | undefined): Promise<void> {
  const start = `${connectRunningElsewhere() ? 'Stop the connect that is running on this computer. ' : ''}${live ? `Disconnect from ${live.node}, then c` : 'C'}`;
  let rows: PendingSettlement[] | null = null;
  try {
    rows = (await within(readSettlements(), DOWN_PLAN_MS, 'reading deposits')) ?? null;
  } catch (err) {
    log.warn(`agent down: deposits not read for the plan: ${(err as Error).message}`);
  }
  if (!rows) {
    confirm(a, o, `${start}lose the open deposits. How many there are is not known now: they could not be read (a per-hour deposit bills until closed). ${live ? 'With --yes the disconnect comes first and does not need them; the' : 'The'} refunds start once Solana answers and go to your wallet.`, { session: live?.id ?? null, perHour: null, perGb: null, depositsUnread: true });
    return;
  }
  // A per-hour deposit is charged until its channel is closed (settlement.ts: refundable = streamLeft(now)), and the
  // app's close-soon timer (settleChannelSoon) never fires in a CLI process that exits, so the plan names it apart.
  // The live session's own deposit reads 'in-use' (settlement.ts inUse): the disconnect frees it and the settle run
  // closes it, so the plan counts it (Linux walk c2 S6 said 0 while --yes closed it). Another session's stays out.
  const due = rows.filter((x) => x.status === 'open' || x.status === 'ready'
    || (x.status === 'in-use' && !!live?.channel && x.channel === live.channel));
  const perHour = due.filter((x) => x.mode === MODE_STREAM).length;
  confirm(a, o, `${start}lose ${perHour} per-hour deposit(s) (they bill until closed) and start closing ${due.length - perHour} per-GB deposit(s); refunds go to your wallet.`, { session: live?.id ?? null, perHour, perGb: due.length - perHour });
}

/** The chain did not answer (every RPC endpoint failed), from the error or from a settle run's own text. */
const chainSilent = (err: unknown): boolean => rpcUnavailableCopy(typeof err === 'string' ? new Error(err) : err) !== null;

/** Disconnected, but the deposits wait for Solana: kept for later (refund-owed.ts) and said, with the command to run. */
function refundWaits(started: number): never {
  const owner = ownerAddress();
  const kept = !!owner && markRefundOwed(owner);
  log.warn('agent down: disconnected; the deposits wait for the chain', { kept, started });
  const what = started ? `${started} refund transaction(s) went out, but the rest could not be read or closed` : 'The deposits could not be read or closed';
  fail(`Disconnected. ${what}, because Solana does not answer. A per-hour deposit goes on billing until it is closed.${kept ? ` The refund starts by itself once Solana answers: in the open app, or with the next "${CLI} agent status".` : ''}`,
    'refund-waiting', `${CLI} settle run --yes`);
}

const down: Cmd = async (a, o) => {
  // With no wallet readSettlements() is [] and the plan would say "close 0 deposits" while some are open.
  // `disconnect` needs no wallet (it only stops the service's session), so an agent that must leave the VPN can.
  if (!ownerAddress()) {
    // E-18: a lost key file is restored, not replaced by an import of "some" wallet.
    const m = walletMissing('agent down');
    if (m.code === 'keyfile-missing') fail(m.message, m.code, `${CLI} disconnect to leave the VPN now; ${m.next}`);
    fail('No wallet, so the deposits cannot be read or closed.', 'no-wallet', `${CLI} disconnect to leave the VPN now; ${CLI} wallet import <file> (the wallet that paid), then ${CLI} agent down --yes to close the deposits`);
  }
  await adoptRunningSession();
  let live = snapshot().session;
  // Leaving the VPN never waits for the chain: with --yes nothing is read before the disconnect. Only the plan reads,
  // and with no answer it says so instead of failing.
  if (!flag(a, 'yes')) await downPlan(a, o, live);
  // A connect still on its way (another command, or the window) would bring the VPN up after this answer and pay for it.
  const other = await stopOtherConnect();
  if (other.stopped) {
    if (!other.ended) fail('Another connect on this computer did not stop within a minute, so the VPN may still come up and its deposit bills. Nothing was disconnected or closed.', 'stop-failed', `${CLI} agent down --yes`);
    await adoptRunningSession(); // it may have come up before the stop landed: it is ended below like any session
    live = snapshot().session;
  }
  const spent = live?.spent ?? null;
  let stopped: unknown = null;
  // `disconnect` as is (it also puts back a system proxy left with no session, and releases the kill switch unless persist).
  try {
    await disconnectCmd(a, { json: true, print: (_h, d) => { stopped = d ?? null; } });
  } catch (err) {
    // A5: no settle runs after a failed disconnect, and a live session's deposit cannot be closed while the session is
    // up (settlement.ts planChannel 'in-use'), so a per-hour deposit keeps billing: say so and name what works.
    // index.ts rewrites an error whose text is a raw service / RPC failure (daemonErrorCopy, rpcUnavailableCopy) and
    // would drop this message and action: take the plain sentence and code here, so the raw text never reaches it.
    const e = err as Error & { code?: string };
    const dc = daemonErrorCopy(e.message);
    const rpc = dc ? null : rpcUnavailableCopy(e);
    const reason = dc?.message ?? rpc?.message ?? e.message;
    fail(`Could not disconnect, so no deposit was closed (a per-hour deposit keeps billing). ${reason}`,
      dc?.code ?? (rpc ? 'rpc-unavailable' : e.code ?? 'stop-failed'), `${CLI} daemon doctor, then ${CLI} agent down --yes again`);
  }
  // One settle run closes the per-hour deposits at once and starts the 2 h close of the per-GB ones.
  const r = await runSettlement();
  // 'busy' (another run in THIS process, settlement.ts:148) is a failure too: answering ok would hide a per-hour deposit still billing.
  if (r.code === 'busy') fail('Disconnected, but another refund run was busy, so the deposits were not closed.', 'busy', `${CLI} settle run --yes`);
  if (!r.ok && chainSilent(r.error)) refundWaits(r.data?.length ?? 0);
  if (!r.ok) fail(r.error ?? 'Settling failed.', r.code ?? 'settle-failed', `${CLI} settle list`);
  const signatures = r.data ?? [];
  let left: PendingSettlement[];
  try {
    left = await readSettlements();
  } catch (err) {
    if (!chainSilent(err)) throw err;
    refundWaits(signatures.length);
  }
  const refundable = left.reduce((t, x) => t + BigInt(x.refundable || '0'), 0n);
  const readyAt = left.reduce((t, x) => Math.max(t, x.readyAt ?? 0), 0);
  const next = readyAt ? `${CLI} settle run --yes after ${new Date(readyAt * 1000).toISOString()} (a closing deposit waits 2 h), then ${CLI} settle withdraw --yes`
      : left.length ? `${CLI} settle list` : `${CLI} agent up --yes to connect again`;
  const ans = { ok: true, disconnected: stopped, ...(other.stopped ? { stoppedConnect: true } : {}), spent: spent === null ? null : tdvpn(spent), refundable: tdvpn(refundable), readyAt: readyAt || null, signatures, pending: left, next };
  o.print(`Disconnected.${spent !== null ? ` Spent ${tdvpn(spent)} tDVPN.` : ''} Refundable ${tdvpn(refundable)} tDVPN.\nNext: ${next}`, ans);
};

/** No session's internet answers (status-cmd's TCP-only probe, same budget as `status`). */
async function noInternet(): Promise<boolean> {
  return (await within(internetProbe(STATUS_NET_BUDGET_MS), STATUS_NET_BUDGET_MS + 300, 'the internet check')) === false;
}

// ─── agent status ───
/** What to do next from where the agent stands. Pure; unit-tested. */
export function statusNext(p: { owner: string | null; wallet: WalletStatus | null | undefined; live: boolean; reachable: boolean; device: string | null; blocked?: boolean; noWalletNext?: string; reconnectNext?: string | null }): string {
  if (p.reconnectNext) return p.reconnectNext; // E-41 (C): reconnecting with the internet held
  const noWalletNext = p.noWalletNext ?? nextFor('no-wallet'); // E-18: walletMissing() when known
  // CODE-AUDIT M13 (A): no session and no internet (kill switch held): both ways out, never only "agent up".
  if (p.blocked && !p.live) return p.owner ? `${CLI} agent up --yes to reconnect through a server (protection stays), or ${CLI} daemon restore-network to go direct (protection off until the next connect)` : `${CLI} daemon restore-network (the internet is blocked), then ${noWalletNext}`;
  if (!p.owner) return noWalletNext;
  if (p.live) return `${CLI} agent down --yes`;
  if (!p.wallet) return `${CLI} agent status (the balances could not be read; try again in a moment)`;
  const short: string[] = [];
  if (!p.wallet.ready && p.wallet.ownerLamports < AGENT_SOL_MIN) short.push(`${sol(AGENT_SOL_MIN)} SOL`);
  if (BigInt(p.wallet.ownerTdvpn) + BigInt(p.wallet.userBalance) === 0n) short.push('tDVPN (enough for one deposit: node price x units)');
  if (short.length) return `send at least ${short.join(' and ')} to ${p.owner}, then ${CLI} agent up --yes`;
  if (p.device && !p.reachable) return nextFor('daemon-missing');
  return `${CLI} agent up --yes`;
}

/** The refund kept by an `agent down` that could not reach Solana. True = started; false = it still waits. */
async function owedRefundNow(): Promise<boolean> {
  try {
    return (await within(settleOwedRefund(), 45_000, 'the refund kept from agent down')) ?? false;
  } catch (err) {
    log.warn(`agent status: the kept refund still waits: ${(err as Error).message}`);
    return false;
  }
}

/** The deposits on chain, or null when they cannot be read in the status budget (a failed read is logged, never thrown). */
async function readDeposits(): Promise<PendingSettlement[] | null> {
  try {
    return (await within(readSettlements(), STATUS_NET_BUDGET_MS, 'reading deposits')) ?? null;
  } catch (err) {
    log.warn(`agent status: deposits not read: ${(err as Error).message}`);
    return null;
  }
}

/** The session the server ended within the last 30 min (dvpnd's own reason in history), else null. */
function endedByServer(now = Date.now()): { node: string; endedAt: number; reason: string } | null {
  try {
    const h = listHistory()[0];
    return h?.endedAt && now - h.endedAt < 30 * 60_000 && stoppedReason(h.closeReason) ? { node: h.node, endedAt: h.endedAt, reason: h.closeReason! } : null;
  } catch (err) {
    log.warn(`agent status: history not read: ${(err as Error).message}`);
    return null;
  }
}

/** The connection that another device or app of this wallet took over, else null. */
function takenOver(rows: PendingSettlement[] | null): { node: string; endedAt: string } | null {
  try {
    return endedElsewhere(listHistory()[0], rows);
  } catch (err) {
    log.warn(`agent status: history not read: ${(err as Error).message}`);
    return null;
  }
}

const status: Cmd = async (_a, o) => {
  let sessionRead = false;
  const owner = ownerAddress();
  const [wallet, deposits] = await Promise.all([
    owner ? within(refreshWallet(), STATUS_NET_BUDGET_MS, 'the wallet read') : Promise.resolve(null),
    owner ? readDeposits() : Promise.resolve(null),
    within(adoptRunningSession({ watch: false }).then(() => { sessionRead = true; }), STATUS_NET_BUDGET_MS, 'reading the daemon session'),
  ]);
  // An earlier `agent down` could not reach Solana: the refund it asked for starts now that the deposits can be read.
  const refundDone = owner && deposits && refundOwedAt(owner) !== null ? await owedRefundNow() : null;
  const live = snapshot().session;
  const d = daemonInfo();
  const ipWait = statusLeft(IP_WAIT_MS), ipFrom = Date.now();
  const ip = live ? await exitIp(live.id, ipWait) : null;
  const ipLate = !!live && !ip && Date.now() - ipFrom >= ipWait - 50; // out of time; null at once = the check is off
  // The service did not answer in time: it may be reconnecting. Never "no session", never a step that pays.
  const notSure = !live && (!sessionRead || sessionStateUnknown());
  // E-35 / E-36: a session whose exit address is this computer's own is not tunnelled; one the server ended says why.
  const liveStopped = !!live && exitIsDirect(ip, homeIp());
  const ended = !live && !notSure ? endedByServer() : null;
  const stopped = liveStopped ? { node: live!.node, session: live!.id, reason: 'the exit address is this computer\'s own' } : ended ? { node: ended.node, session: null, reason: ended.reason } : null;
  const stopKind = ended ? endKind(ended.reason) ?? 'no-answer' : 'no-answer';
  if (ended) recordFailed(ended.node, stopKind); // never for a session the service still runs
  const connected = !!live && !liveStopped;
  const blocked = !live && !notSure && await noInternet();
  const missing = owner ? null : walletMissing();
  const away = owner && !live && !notSure && d.reachable ? takenOver(deposits) : null;
  const dNext = !connected && !away && deposits ? depositNext(deposits) : null;
  // Blocked: the way out of the block comes first, the reconnect or the deposit step goes to alsoNext.
  const blockedDeposit = blocked && !!dNext && !stopped;
  const stoppedAlso = blocked ? `then ${CLI} agent up --yes to reconnect, or ${CLI} agent down --yes to close the deposit` : SERVER_STOPPED_ALSO;
  const next = notSure && owner ? `${CLI} agent status` : away ? (blocked ? `${CLI} daemon restore-network` : `${CLI} agent status`) : blocked && (stopped || blockedDeposit) ? `${CLI} daemon restore-network` : stopped ? SERVER_STOPPED_NEXT : dNext ?? statusNext({ owner, wallet, live: connected, reachable: d.reachable, device: d.device, blocked, noWalletNext: missing?.next, reconnectNext: reconnectBlockedNext(snapshot().conn) });
  const message = stopped ? `${liveStopped ? NOT_THROUGH_NODE : END_MESSAGE[stopKind]} ${depositSafe(deposits ?? [])}` : null;
  const notKnown = notKnownList({ service: d.late === true, session: notSure, balances: !!owner && !wallet, exitAddress: connected && ipLate });
  const ans = {
    ok: true, address: owner, ...(missing?.code === 'keyfile-missing' ? { keyfileMissing: missing.message } : {}), sol: wallet ? sol(wallet.ownerLamports) : null, tdvpn: wallet ? tdvpn(wallet.ownerTdvpn) : null,
    refundable: wallet ? tdvpn(wallet.userBalance) : null, device: d.device, service: d.reachable,
    connected, ...(connected && live ? { session: live.id, node: live.node, protocol: live.service, spent: tdvpn(live.spent), exitIp: ip?.ip ?? null, wholeDevice: sessionWholeDevice(live), socks: live.proxyEndpoint && !isAndroid() ? `socks5h://${live.proxyEndpoint}` : null } : {}),
    ...(live && sessionWarningCopy(live.warning) ? { warning: live.warning, warningNote: sessionWarningCopy(live.warning) } : {}),
    ...(stopped ? { code: stopKind, message, serverStopped: stopped, alsoNext: stoppedAlso } : {}),
    ...(blockedDeposit ? { alsoNext: `then ${dNext}` } : {}),
    ...(away ? { connectedElsewhere: away, message: ELSEWHERE_MESSAGE, alsoNext: ELSEWHERE_ALSO } : {}),
    ...(notSure ? { sessionUnknown: true, message: 'The VPN service did not answer in time, so it is not known yet whether a session runs. Ask again in a moment.' } : {}),
    ...(notKnown.length ? { notKnown } : {}),
    ...(deposits?.length && depositRows(deposits).length ? { deposits: depositRows(deposits) } : {}),
    // A read that missed the budget (slow public RPC) looked like "no deposits": say it was not read.
    ...(owner && deposits === null ? { depositsUnread: true, depositsNote: `not read: the network did not answer in time, so open deposits may be missing here; ${CLI} settle list --json reads them` } : {}),
    ...(refundDone !== null ? { refundStarted: refundDone } : {}),
    ...(blocked ? { blocked: true } : {}), next,
  };
  o.print(`${connected && live ? `Connected to ${live.node} (${live.service})` : stopped ? `Not connected: ${message}` : away ? `Not connected${blocked ? ', and the internet is blocked' : ''}: ${ELSEWHERE_MESSAGE}` : blocked ? 'Not connected, and the internet is blocked' : notSure ? 'Not known yet whether a session runs: the VPN service did not answer in time' : 'Not connected'}. Wallet ${owner ?? 'none'}${wallet ? `  ${sol(wallet.ownerLamports)} SOL  ${tdvpn(wallet.ownerTdvpn)} tDVPN` : ''}\nNext: ${next}`, ans);
};

export const agentCmd: Cmd = async (a, o) => {
  const sub = a._[1] ?? 'status';
  if (sub === 'up') return up(a, o);
  if (sub === 'down') return down(a, o);
  if (sub === 'status') return status(a, o);
  throw new UsageError(`unknown: agent ${sub} (up | down | status)`);
};
