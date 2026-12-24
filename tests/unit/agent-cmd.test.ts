// ─── `agent up | down | status` (the agent tools): thin commands over the existing services ───
// Services injected as in status-no-hang.test.ts: nothing touches the chain, the daemon or the network.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const OWNER = 'Owner1111111111111111111111111111111111111';
const st = vi.hoisted(() => ({
  owner: 'Owner1111111111111111111111111111111111111' as string | null,
  session: null as Record<string, unknown> | null,
  publicIp: null as Record<string, unknown> | null,
  nodes: [] as Record<string, unknown>[],
  wallet: null as Record<string, unknown> | null,
  device: 'Dev1111' as string | null,
  reachable: true,
  connectResult: null as Record<string, unknown> | null,
  settlements: [] as Record<string, unknown>[],
  settleBusy: false,
  chainSilent: false,
  owedSettled: 0,
  order: [] as string[],
  disconnectThrows: null as (Error & { code?: string }) | null,
  tun: false,
  marker: [] as unknown[],
  internet: true,
  homeIp: '198.51.100.7' as string | null,
  calls: { connect: [] as unknown[], init: 0, settle: 0, disconnect: 0, settleOnly: undefined as string[] | undefined },
}));

vi.mock('../../src/cli/commands', () => ({
  confirm: (a: { flags: Record<string, unknown> }, o: { print: (h: string, d?: unknown) => void }, what: string) => {
    if (a.flags.yes === true) return;
    o.print(what, { needsConfirm: true, what });
    throw new Error('needs --yes');
  },
  disconnectCmd: async (_a: unknown, o: { print: (h: string, d?: unknown) => void }) => { st.calls.disconnect++; st.order.push('disconnect'); if (st.disconnectThrows) throw st.disconnectThrows; st.session = null; o.print('Disconnected.', { ok: true }); },
}));
vi.mock('../../src/cli/status-cmd', () => ({ within: <T>(p: Promise<T>) => p, STATUS_NET_BUDGET_MS: 2500, internetProbe: async () => st.internet, reconnectBlockedNext: () => null }));
vi.mock('../../src/main/app-state', () => ({ snapshot: () => ({ session: st.session, publicIp: st.publicIp, homeIp: st.homeIp }) }));
vi.mock('../../src/main/daemon/settings', () => ({ serviceUsesTun: () => st.tun }));
vi.mock('../../src/main/home-ip', () => ({ loadHomeIp: () => undefined }));
vi.mock('../../src/main/services/agent-marker', () => ({ writeAgentMarker: (m: unknown) => { st.marker.push(m); } }));
vi.mock('../../src/main/scheduler', () => ({ runJobNow: async () => ({ ok: true }) }));
vi.mock('../../src/main/services/wallet', () => ({ refreshWallet: async () => st.wallet }));
vi.mock('../../src/main/services/nodes', () => ({ refreshNodes: async () => st.nodes, nodeViews: () => st.nodes }));
// Skip the server that just failed: the file is faked, the pool logic (withoutFailed / skippedNote) is real.
const hist = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[] }));
vi.mock('../../src/main/services/history', () => ({ listHistory: () => hist.rows }));
const lf = vi.hoisted(() => ({ failed: null as null | { node: string; code: string; at: number }, recorded: [] as unknown[][], cleared: 0 }));
vi.mock('../../src/cli/last-failed', async (orig) => ({
  ...(await orig<object>()),
  recentFailed: () => lf.failed,
  recordFailed: (...x: unknown[]) => { lf.recorded.push(x); },
  clearFailed: () => { lf.cleared++; },
}));
const elsewhere = vi.hoisted(() => ({ unknown: false, running: false, ends: true, leaves: null as Record<string, unknown> | null, onRivals: null as null | (() => void) })); // a connect of another process
vi.mock('../../src/main/services/connection', () => ({
  payerOf: async (channel: string) => (channel === 'ChPaid' ? 'PayerWallet111111' : null),
  adoptRunningSession: async () => undefined,
  sessionStateUnknown: () => elsewhere.unknown,
  connectRunningElsewhere: () => elsewhere.running,
  stopOtherConnect: async () => { if (!elsewhere.running) return { stopped: false, ended: true }; st.order.push('stop-other'); if (elsewhere.ends) elsewhere.running = false; if (elsewhere.leaves) st.session = elsewhere.leaves; return { stopped: true, ended: elsewhere.ends }; },
  connect: async (req: unknown) => { st.calls.connect.push(req); return st.connectResult; },
}));
const hostDir = vi.hoisted(() => ({ dir: '' })); // the kept refund lives in the data dir
vi.mock('../../src/main/host', () => ({ getHost: () => ({ dataDir: hostDir.dir }) }));
const SILENT = vi.hoisted(() => 'all RPC endpoints failed:\n(no answer after 20 s)');
vi.mock('../../src/main/services/settlement', () => ({
  readSettlements: async () => { st.order.push('read'); if (st.chainSilent) throw new Error(SILENT); return st.settlements; },
  settleOwedRefund: async () => { st.owedSettled++; return true; },
  runSettlement: async (only?: string[]) => { if (st.chainSilent) return { ok: false, error: SILENT, code: 'settle-failed', data: [] }; if (st.settleBusy) return { ok: false, error: 'A refund is already running.', code: 'busy' }; st.calls.settle++; st.calls.settleOnly = only; st.settlements = st.settlements.map((s) => ({ ...s, status: 'closing', readyAt: 1_900_000_000 })); return { ok: true, data: ['Sig1'] }; },
}));
const planRows = vi.hoisted(() => ({ rows: [{ node: 'NodeB', live: true }, { node: 'NodeC', live: false }] }));
vi.mock('../../src/main/services/plans', () => ({
  refreshSubscriptions: async () => [{ address: 'Sub111', plan: 'Plan111', provider: 'Prov111', active: true }],
  roster: async () => planRows.rows,
}));
vi.mock('../../src/main/daemon/manager', () => ({
  daemonInfo: () => ({ reachable: st.reachable, device: st.device }),
  initDevice: async () => { st.calls.init++; st.device = 'DevNew'; return { ok: true, device: 'DevNew' }; },
  deviceRecord: () => null, // E-18: no device record, so no-wallet keeps the plain create step
}));
vi.mock('../../src/main/system/tunnels', () => ({ rivalVpns: async () => { elsewhere.onRivals?.(); return []; } }));
vi.mock('../../src/main/system/settings', () => ({ getSettings: () => ({ defaultBasis: 'per_gb', defaultGb: 1, defaultHours: 1 }) }));
vi.mock('../../src/main/wallet/vault', () => ({ ownerAddress: () => st.owner, noWallet: () => ({ error: 'Set up a wallet first.', code: 'no-wallet' }) }));

const { agentCmd, agentInputs, filterNodes, statusNext, nextFor, withProtocolHint, AGENT_SOL_MIN } = await import('../../src/cli/agent-cmd');

const node = (address: string, o: Record<string, unknown> = {}): Record<string, unknown> => ({
  address, countryCode: 'DE', protocolNames: ['v2ray'], pricePerGb: '1000000', pricePerHour: '0', probe: { ok: true, latencyMs: 50 }, favourite: false, ...o,
});
const args = (line: string): { _: string[]; flags: Record<string, string | true> } => {
  const out = { _: [] as string[], flags: {} as Record<string, string | true> };
  const w = line.split(' ');
  for (let i = 0; i < w.length; i++) {
    if (w[i].startsWith('--')) { const k = w[i].slice(2); if (w[i + 1] && !w[i + 1].startsWith('--')) out.flags[k] = w[++i]; else out.flags[k] = true; } else out._.push(w[i]);
  }
  return out;
};
async function run(line: string): Promise<{ data: Record<string, unknown>[]; error: (Error & { code?: string; action?: string }) | null }> {
  const data: Record<string, unknown>[] = [];
  try {
    await agentCmd(args(line) as never, { json: true, print: (_h: string, d?: unknown) => { data.push(d as Record<string, unknown>); } });
    return { data, error: null };
  } catch (err) {
    return { data, error: err as Error & { code?: string; action?: string } };
  }
}
const funded = { owner: OWNER, ready: true, ownerLamports: 50_000_000, ownerTdvpn: '10000000', userBalance: '0' };
const live = { id: 'S1', node: 'NodeA', service: 'v2ray', channel: 'Chan1', proxyEndpoint: '127.0.0.1:1080', spent: '250000' };

beforeEach(() => {
  st.owner = OWNER; st.session = null; st.publicIp = null; st.wallet = { ...funded }; st.device = 'Dev1111'; st.reachable = true;
  st.nodes = [node('NodeA', { probe: { ok: true, latencyMs: 90 } }), node('NodeB', { countryCode: 'NL', protocolNames: ['wireguard'], probe: { ok: true, latencyMs: 20 } }), node('NodeD', { probe: { ok: false, latencyMs: 5 } })];
  st.connectResult = { ok: true, data: { ...live } };
  st.settlements = []; hostDir.dir = fs.mkdtempSync(path.join(os.tmpdir(), 'owed-')); st.settleBusy = false; st.chainSilent = false; st.owedSettled = 0; st.order = []; st.disconnectThrows = null; st.tun = false; st.homeIp = '198.51.100.7'; st.marker = []; st.internet = true;
  st.calls = { connect: [], init: 0, settle: 0, disconnect: 0, settleOnly: undefined };
  lf.failed = null; lf.recorded = []; lf.cleared = 0; hist.rows = [];
});

describe('agent up: skip the server that just failed', () => {
  it('picks the same server by default (positive control for the pick)', async () => {
    await run('agent up --yes');
    expect((st.calls.connect[0] as { node: string }).node).toBe('NodeB');
    expect(lf.cleared).toBe(1);
  });
  it('a server that failed within 10 min is left out, and the answer says so', async () => {
    lf.failed = { node: 'NodeB', code: 'node-offline', at: Date.now() - 3 * 60_000 };
    const r = await run('agent up --yes');
    expect((st.calls.connect[0] as { node: string }).node).toBe('NodeA');
    expect(r.data[0]).toMatchObject({ skipped: { node: 'NodeB', code: 'node-offline' }, skippedNote: 'skipped NodeB: it failed 3 min ago (node-offline); --node NodeB tries it anyway' });
  });
  it('--node names it: tried anyway, nothing skipped', async () => {
    lf.failed = { node: 'NodeB', code: 'node-offline', at: Date.now() };
    const r = await run('agent up --node NodeB --yes');
    expect((st.calls.connect[0] as { node: string }).node).toBe('NodeB');
    expect(r.data[0].skipped).toBeUndefined();
  });
  it('a failure on the server is recorded; one that is not the server is not', async () => {
    st.connectResult = { ok: false, error: 'x', code: 'tunnel-failed' };
    await run('agent up --yes');
    expect(lf.recorded).toEqual([['NodeB', 'tunnel-failed']]);
    lf.recorded = [];
    st.connectResult = { ok: false, error: 'x', code: 'dns-apply' };
    await run('agent up --yes');
    expect(lf.recorded).toEqual([]);
  });
});

describe('agent inputs', () => {
  const d = { basis: 'per_gb', gb: 1, hours: 1 };
  it('refuses a bad basis, protocol, country or price before anything runs', () => {
    expect(() => agentInputs(args('agent up --basis per_week') as never, d)).toThrow(/--basis/);
    expect(() => agentInputs(args('agent up --protocol ipsec') as never, d)).toThrow(/--protocol/);
    expect(() => agentInputs(args('agent up --country Germany') as never, d)).toThrow(/--country/);
    expect(() => agentInputs(args('agent up --max-price cheap') as never, d)).toThrow(/--max-price/);
    expect(() => agentInputs(args('agent up --units 0') as never, d)).toThrow(/--units/);
  });
  it('normalises the good ones (any = no protocol filter, country upper-case, price in base units)', () => {
    expect(agentInputs(args('agent up --protocol any --country de --max-price 0.5') as never, d)).toMatchObject({ protocol: undefined, country: 'DE', maxPrice: '500000', basis: 'per_gb', units: 1 });
  });
});

describe('filterNodes (the plain filter before pickQuickNode)', () => {
  it('keeps nodes by protocol, country, the basis on sale and the price cap', () => {
    const l = [node('A'), node('B', { countryCode: 'NL' }), node('C', { pricePerGb: '3000000' }), node('E', { pricePerGb: '0', pricePerHour: '5' })];
    expect(filterNodes(l as never, { basis: 'per_gb', country: 'DE', maxPrice: '2000000' }).map((n) => n.address)).toEqual(['A']);
    expect(filterNodes(l as never, { basis: 'per_hour' }).map((n) => n.address)).toEqual(['E']);
  });
  it('prefers nodes that offer only the asked protocol (dvpnd picks the service on a multi-protocol node)', () => {
    const l = [node('Multi', { protocolNames: ['v2ray', 'wireguard'] }), node('Only', { protocolNames: ['wireguard'] })];
    expect(filterNodes(l as never, { basis: 'per_gb', protocol: 'wireguard' }).map((n) => n.address)).toEqual(['Only']);
  });
  it('a plan session ignores prices and keeps the live roster only', () => {
    const l = [node('NodeB', { pricePerGb: '0' }), node('NodeX')];
    expect(filterNodes(l as never, { basis: 'per_gb', only: ['NodeB'] }).map((n) => n.address)).toEqual(['NodeB']);
  });
});

describe('agent up', () => {
  it('no wallet: error with the next command, nothing else runs', async () => {
    st.owner = null;
    const r = await run('agent up --yes');
    expect(r.error?.code).toBe('no-wallet');
    expect(r.error?.action).toMatch(/^devnet-dvpn wallet create --keyfile/);
    expect(st.calls.connect).toEqual([]);
  });
  it('without --yes: shows the deposit and stops (no connect)', async () => {
    const r = await run('agent up');
    expect(r.data[0]).toMatchObject({ needsConfirm: true });
    expect(st.calls.connect).toEqual([]);
  });
  it('picks the lowest-latency online match and calls connect() exactly as `connect` does', async () => {
    st.publicIp = { ip: '203.0.113.9', sid: 'S1', viaProxy: true, directIp: '198.51.100.7' };
    const r = await run('agent up --protocol v2ray --country DE --yes');
    expect(r.error).toBeNull();
    expect(st.calls.connect).toEqual([{ node: 'NodeA', basis: 'per_gb', units: 1, confirmed: true, subscription: undefined, shownEscrow: '1000000' }]);
    // The app shows 'Agentic connection is on' from this marker (agent-marker.ts, connect-5e).
    expect(st.marker).toEqual([{ session: 'S1', node: 'NodeA', protocol: 'v2ray' }]);
    expect(r.data).toHaveLength(1);
    expect(r.data[0]).toMatchObject({
      ok: true, connected: true, session: 'S1', node: 'NodeA', protocol: 'v2ray', country: 'DE', exitIp: '203.0.113.9', directIp: '198.51.100.7',
      socks: 'socks5h://127.0.0.1:1080', deposit: { basis: 'per_gb', units: 1, tdvpn: '1', baseUnits: '1000000' },
    });
    expect(r.data[0]).toMatchObject({ wholeDevice: false });
    expect(r.data[0].next).toBe('devnet-dvpn agent down --yes'); // E-38: one plain command
    expect(r.data[0].note).toBe('send traffic through socks5h://127.0.0.1:1080 (e.g. curl --proxy socks5h://127.0.0.1:1080 https://api.ipify.org); only apps that use it go through the node; when done: devnet-dvpn agent down --yes');
  });
  it('V2Ray whole-device (tun on, Windows rc2): directIp is the own address read before, never the node; next says the whole computer', async () => {
    st.tun = true;
    // What Windows rc2 measured: direct and via SOCKS both exit by the node.
    st.publicIp = { ip: '203.0.113.9', sid: 'S1', viaProxy: true, directIp: '203.0.113.9' };
    const r = await run('agent up --protocol v2ray --country DE --yes');
    expect(r.data[0]).toMatchObject({ wholeDevice: true, exitIp: '203.0.113.9', directIp: '198.51.100.7', socks: 'socks5h://127.0.0.1:1080' });
    expect(r.data[0].next).toBe('devnet-dvpn agent down --yes');
    expect(r.data[0].note).toBe('the whole computer goes through the node (socks5h://127.0.0.1:1080 works too); when done: devnet-dvpn agent down --yes');
    st.homeIp = null;
    st.session = { ...live };
    const n = await run('agent up --yes');
    expect(n.data[0]).toMatchObject({ wholeDevice: true, reused: true, directIp: null }); // unknown, never the node's
  });
  it('with no filter, lowest latency wins (NodeB, 20 ms); an offline node never does', async () => {
    st.connectResult = { ok: true, data: { ...live, node: 'NodeB', service: 'wireguard', proxyEndpoint: '' } };
    const r = await run('agent up --yes');
    expect((st.calls.connect[0] as { node: string }).node).toBe('NodeB');
    expect(r.data[0]).toMatchObject({ socks: null, protocol: 'wireguard', wholeDevice: true });
    expect(r.data[0].note).toMatch(/whole|traffic now goes through the node/);
  });
  it('already connected: answers the live session, pays nothing (idempotent)', async () => {
    st.session = { ...live };
    const r = await run('agent up --yes');
    expect(st.calls.connect).toEqual([]);
    expect(r.data[0]).toMatchObject({ reused: true, session: 'S1', deposit: null });
  });
  it('already connected: the answer names who paid, read from the deposit; not known stays not known', async () => {
    st.session = { ...live, id: 'S-paid', channel: 'ChPaid' };
    const r = await run('agent up --yes');
    expect(r.data[0]).toMatchObject({ reused: true, payer: 'PayerWallet111111' });
    expect(r.data[0].payerNote).toMatch(/^Paid (by|from) Paye\.\.\.1111/);
    for (const channel of ['ChOther', '']) { // unreadable, and a plan session without a deposit
      st.session = { ...live, id: `S-${channel}`, channel };
      const n = await run('agent up --yes');
      expect(n.data[0]).toMatchObject({ reused: true, payer: null, payerNote: null });
    }
    expect(st.calls.connect).toEqual([]);
  });
  it('already connected to the asked node: reused, no switch', async () => {
    st.session = { ...live };
    const r = await run('agent up --node NodeA --protocol wireguard --yes');
    expect(st.calls.connect).toEqual([]);
    expect(r.data[0]).toMatchObject({ reused: true, country: 'DE' });
  });
  it('connected elsewhere than asked: one connect() through the switch path (kill switch kept), never disconnect', async () => {
    st.session = { ...live };
    st.connectResult = { ok: true, data: { ...live, id: 'S2', node: 'NodeB', service: 'wireguard', proxyEndpoint: '' } };
    const r = await run('agent up --country NL --yes');
    expect(st.calls.disconnect).toBe(0);
    expect(st.calls.connect).toEqual([{ node: 'NodeB', basis: 'per_gb', units: 1, confirmed: true, subscription: undefined, switch: true, shownEscrow: '1000000' }]);
    expect(r.data[0]).toMatchObject({ session: 'S2', node: 'NodeB', country: 'NL' });
  });
  it('a switch never re-picks the live server (Q0559): the only match being the current node is no-nodes', async () => {
    st.session = { ...live, service: 'xray' };
    const r = await run('agent up --protocol v2ray --country DE --yes');
    expect(r.error?.code).toBe('no-nodes');
    expect(st.calls.connect).toEqual([]);
  });
  it('without --yes, a switch says so first', async () => {
    st.session = { ...live };
    const r = await run('agent up --country NL');
    expect(String(r.data[0].what)).toMatch(/^Switch from NodeA\. Connect to NodeB/);
    expect(st.calls.connect).toEqual([]);
  });
  it('protocol-missing names a protocol this computer has, or the driver repair', () => {
    expect(nextFor('protocol-missing')).toBe('devnet-dvpn daemon drivers (it lists the protocols ready on this computer), then devnet-dvpn agent up --protocol <a ready one> --yes; or devnet-dvpn daemon repair-drivers --yes'); // E-5: never a fixed protocol
    expect(nextFor('daemon-missing', 'linux')).toMatch(/passwordless sudo, or a person types the password/);
    expect(nextFor('daemon-missing', 'darwin')).toMatch(/passwordless sudo/);
    // Windows: no sudo; one UAC prompt an agent cannot answer (the testing team review).
    expect(nextFor('daemon-missing', 'win32')).toMatch(/^devnet-dvpn daemon install --yes from an elevated shell or an administrator SSH login/);
    expect(nextFor('daemon-relogin', 'win32')).toMatch(/once from an elevated shell .*does not accept this account yet/);
    expect(nextFor('daemon-missing', 'win32')).not.toMatch(/sudo/);
    // Matched without the CLI name in front: the docs/UI-CONTROLS.md scanner would list this file as running `test stop`.
    expect(nextFor('test-running')).toMatch(/ test stop, then .* agent up --yes$/);
    expect(nextFor('rpc-busy')).toMatch(/^devnet-dvpn agent up --yes again in a minute/);
    // E-1: a screen ('Open Wallet') is no next step; the device limit is raised with one command.
    expect(nextFor('spending-limit')).toBe('devnet-dvpn device setup --allowance <N> --yes (N = grant.allowance from "devnet-dvpn device show --json" divided by 1000000, plus the deposit, in tDVPN), then devnet-dvpn agent up --yes');
    // Refused before paying (CODE-AUDIT U-13 / E3 / E12): try again, not agent status.
    for (const c of ['price-changed', 'deposit-unusable', 'deposits-unread']) expect(nextFor(c)).toBe('devnet-dvpn agent up --yes again (nothing was paid; it reads the price fresh)');
    expect(nextFor('something-new')).toBe('devnet-dvpn agent status');
  });
  it('no device key yet: runs daemon init first, then connects', async () => {
    st.device = null;
    await run('agent up --yes');
    expect(st.calls.init).toBe(1);
    expect(st.calls.connect).toHaveLength(1);
  });
  // K4: reuse compares node / protocol / country only; deposit flags are ignored while a session is live.
  it('a live session is reused whatever --basis / --units / --max-price / --plan say', async () => {
    st.session = { ...live };
    const r = await run('agent up --basis per_hour --units 3 --max-price 9 --plan Sub1 --yes');
    expect(r.data[0]).toMatchObject({ reused: true, session: 'S1', deposit: null });
    expect(st.calls.connect).toHaveLength(0);
  });
  // Pins what AGENT-COMMANDS.md says runs without --yes: the device key (local, no transaction), never the connect.
  it('no device key, WITHOUT --yes: runs daemon init once, never connects, answers needsConfirm', async () => {
    st.device = null;
    const r = await run('agent up');
    expect(st.calls.init).toBe(1);
    expect(st.calls.connect).toHaveLength(0);
    expect(r.error?.message).toBe('needs --yes');
    expect(r.data[0]).toMatchObject({ needsConfirm: true });
  });
  it('a plan: only its live roster, the subscription passed to connect(), no deposit', async () => {
    st.nodes = [...st.nodes, node('NodeC')];
    const r = await run('agent up --plan Sub111 --yes');
    expect(st.calls.connect).toEqual([{ node: 'NodeB', basis: 'per_gb', units: 1, confirmed: true, subscription: { provider: 'Prov111', subscription: 'Sub111' } }]);
    expect(r.data[0].deposit).toEqual({ plan: 'Sub111', tdvpn: '0' });
  });
  it('a plan server its provider reports as not answering: said so, never "does not match the filters"', async () => {
    st.nodes = [...st.nodes, node('NodeC')];
    const r = await run('agent up --plan Sub111 --node NodeC --yes');
    expect(r.error?.code).toBe('no-nodes');
    expect(r.error?.message).toBe('Node NodeC is not picked: this plan\'s provider reports that it does not answer right now; trying again in a few minutes can help. Nothing was paid.');
    expect(r.error?.action).toBe('devnet-dvpn agent up --node NodeC --plan Sub111 --yes again in a few minutes');
    expect(st.calls.connect).toHaveLength(0);
  });
  it('a server that is not on the plan: said so, with the list of the plan; one that answers is still used', async () => {
    const r = await run('agent up --plan Sub111 --node NodeA --yes');
    expect(r.error?.message).toBe('Node NodeA is not picked: it is not on this plan. Nothing was paid.');
    expect(r.error?.action).toBe('devnet-dvpn plans roster Plan111 --json');
    expect(st.calls.connect).toHaveLength(0);
    await run('agent up --plan Sub111 --node NodeB --yes');
    expect(st.calls.connect).toHaveLength(1);
  });
  it('every server of the plan reported as not answering: said so without --node', async () => {
    const before = planRows.rows;
    planRows.rows = [{ node: 'NodeB', live: false }, { node: 'NodeC', live: false }];
    try {
      const r = await run('agent up --plan Sub111 --yes');
      expect(r.error?.message).toBe('This plan\'s provider reports that none of its servers answers right now; trying again in a few minutes can help. Nothing was paid.');
      expect(st.calls.connect).toHaveLength(0);
    } finally { planRows.rows = before; }
  });
  it('nothing matches: no-nodes with the command that widens the search', async () => {
    const r = await run('agent up --country JP --yes');
    expect(r.error?.code).toBe('no-nodes');
    expect(r.error?.action).toMatch(/nodes list --online --json/);
  });
  it('not funded: says exactly what to send where, before any --yes prompt', async () => {
    st.wallet = { ...funded, ready: false, ownerLamports: 0, ownerTdvpn: '0' };
    const r = await run('agent up');
    expect(r.error?.code).toBe('not-funded');
    expect(r.error?.action).toBe(`send at least 0.02 SOL and 1 tDVPN to ${OWNER}, then devnet-dvpn agent up --yes`);
    expect(AGENT_SOL_MIN).toBe(20_000_000);
  });
  it('a connect() failure keeps its code and names the fix', async () => {
    st.connectResult = { ok: false, error: 'The VPN service is not installed.', code: 'daemon-missing' };
    const r = await run('agent up --yes');
    expect(r.error?.code).toBe('daemon-missing');
    expect(r.error?.action).toBe(nextFor('daemon-missing'));
    expect(r.error?.action).toMatch(/daemon install --yes/);
  });
  it('E-22 (a): a failed start with a deposit open on that server names the deposit, never device setup', async () => {
    st.connectResult = { ok: false, error: 'The server refused the session.', code: 'unauthorized' };
    st.settlements = [{ channel: 'ChanSkew', node: 'NodeA', mode: 0, escrow: '1500000', status: 'open', refundable: '1500000', readyAt: null }];
    const r = await run('agent up --node NodeA --yes');
    expect(r.error?.code).toBe('unauthorized');
    expect(r.error?.action).toBe('a deposit of 1.5 tDVPN is open with this server (ChanSkew): devnet-dvpn agent up --yes picks another node (this server is skipped), or devnet-dvpn agent down --yes closes it and refunds the unused part 2 h after it starts the close (per GB)');
    expect(r.error?.action).not.toMatch(/device setup/);
  });
  it('E-22 (a): a per-hour deposit says it bills until closed; another server\'s deposit is not named', async () => {
    st.connectResult = { ok: false, error: 'x', code: 'tunnel-failed' };
    st.settlements = [{ channel: 'ChanH', node: 'NodeA', mode: 1, escrow: '2000000', status: 'in-use', refundable: '2000000', readyAt: null }];
    expect((await run('agent up --node NodeA --yes')).error?.action).toMatch(/closes it and refunds the unused part at once \(per hour: it bills until closed\)$/);
    st.settlements = [{ channel: 'ChanZ', node: 'NodeZ', mode: 1, escrow: '2000000', status: 'open', refundable: '2000000', readyAt: null }];
    expect((await run('agent up --node NodeA --yes')).error?.action).toBe(nextFor('tunnel-failed'));
  });
  it('E-22 negative control: a refusal before paying never reads or names a deposit', async () => {
    st.connectResult = { ok: false, error: 'x', code: 'node-offline' };
    st.settlements = [{ channel: 'ChanOld', node: 'NodeA', mode: 1, escrow: '2000000', status: 'open', refundable: '2000000', readyAt: null }];
    expect((await run('agent up --node NodeA --yes')).error?.action).toBe(nextFor('node-offline'));
  });
  it('E-22 (b): unauthorized with no deposit checks the grant and the clock first; clock-skew names the minutes', () => {
    expect(nextFor('unauthorized')).toMatch(/^devnet-dvpn device show --json: if the grant is there and not revoked, set this computer's clock/);
    expect(nextFor('clock-skew', 'linux', { error: 'This computer\'s clock is off by about 7 minutes.' })).toBe('set this computer\'s clock to the right time (it is off by about 7 minutes), then devnet-dvpn agent up --yes');
    expect(nextFor('clock-skew')).toBe('set this computer\'s clock to the right time (it is off), then devnet-dvpn agent up --yes');
  });
  it('negative control: an unknown subcommand is a usage error', async () => {
    const r = await run('agent teleport');
    expect(r.error?.message).toMatch(/unknown: agent teleport/);
  });
});

describe('agent down', () => {
  it('--yes: disconnects, starts the refund, says when the rest is ready', async () => {
    st.session = { ...live };
    st.settlements = [{ channel: 'Chan1', mode: 0, status: 'open', refundable: '750000', readyAt: null }];
    const r = await run('agent down --yes');
    expect(st.calls.disconnect).toBe(1);
    expect(st.calls.settle).toBe(1);
    expect(st.calls.settleOnly).toBeUndefined();
    expect(r.data[0]).toMatchObject({ ok: true, spent: '0.25', refundable: '0.75', signatures: ['Sig1'], readyAt: 1_900_000_000 });
    expect(r.data[0].next).toMatch(/^devnet-dvpn settle run --yes after 2030-/);
  });
  it('without --yes: says what it would do (per-hour and per-GB counted apart) and does nothing', async () => {
    const { MODE_STREAM } = await import('../../src/core/chain/idl');
    st.session = { ...live };
    st.settlements = [{ channel: 'Hour1', mode: MODE_STREAM, status: 'open', refundable: '400000', readyAt: null }, { channel: 'Gb1', mode: 0, status: 'ready', refundable: '1', readyAt: null }];
    const r = await run('agent down');
    expect(r.error?.message).toBe('needs --yes');
    expect(r.data[0]).toMatchObject({ needsConfirm: true });
    expect(r.data[0].what).toBe('Disconnect from NodeA, then close 1 per-hour deposit(s) (they bill until closed) and start closing 1 per-GB deposit(s); refunds go to your wallet.');
    expect(st.calls.disconnect).toBe(0);
    expect(st.calls.settle).toBe(0);
  });
  // Linux walk c2 S6: the live session's own deposit reads 'in-use'; the preview said 0 while --yes then closed it.
  it('without --yes: counts the live per-GB session\'s deposit; not another session\'s, not one already closing', async () => {
    st.session = { ...live };
    st.settlements = [{ channel: 'Chan1', mode: 0, status: 'in-use', refundable: '0', readyAt: null },
      { channel: 'Other1', mode: 0, status: 'in-use', refundable: '0', readyAt: null },
      { channel: 'Old1', mode: 0, status: 'closing', refundable: '5', readyAt: 1_900_000_000 }];
    const r = await run('agent down');
    expect(r.data[0].what).toBe('Disconnect from NodeA, then close 0 per-hour deposit(s) (they bill until closed) and start closing 1 per-GB deposit(s); refunds go to your wallet.');
    expect(st.calls.settle).toBe(0);
  });
  it('without --yes: counts the live per-hour session\'s deposit as per-hour', async () => {
    const { MODE_STREAM } = await import('../../src/core/chain/idl');
    st.session = { ...live };
    st.settlements = [{ channel: 'Chan1', mode: MODE_STREAM, status: 'in-use', refundable: '0', readyAt: null }];
    const r = await run('agent down');
    expect(r.data[0].what).toMatch(/close 1 per-hour deposit\(s\) .* start closing 0 per-GB/);
  });
  it('without --yes and no session: an open deposit is counted as before, an in-use one is not', async () => {
    st.settlements = [{ channel: 'Gb1', mode: 0, status: 'open', refundable: '1', readyAt: null }, { channel: 'Other1', mode: 0, status: 'in-use', refundable: '0', readyAt: null }];
    const r = await run('agent down');
    expect(r.data[0].what).toBe('Close 0 per-hour deposit(s) (they bill until closed) and start closing 1 per-GB deposit(s); refunds go to your wallet.');
  });
  it('--yes: a busy refund run is a failure (code busy), never ok with the deposits left open', async () => {
    st.session = { ...live };
    st.settleBusy = true;
    const r = await run('agent down --yes');
    expect(st.calls.disconnect).toBe(1);
    expect(r.error).toMatchObject({ code: 'busy', action: 'devnet-dvpn settle run --yes' });
    expect(r.data.find((d: { ok?: boolean }) => d?.ok === true && 'signatures' in d)).toBeUndefined();
  });
  it('--yes: a disconnect that throws settles nothing and says the deposit is still open (A5)', async () => {
    const { MODE_STREAM } = await import('../../src/core/chain/idl');
    st.session = { ...live };
    st.settlements = [{ channel: 'Chan1', mode: MODE_STREAM, status: 'in-use', refundable: '0', readyAt: null }];
    st.disconnectThrows = Object.assign(new Error('the VPN service did not answer'), { code: 'daemon-unavailable' });
    const r = await run('agent down --yes');
    expect(st.calls.settle).toBe(0);
    expect(r.error).toMatchObject({ code: 'daemon-unavailable', action: 'devnet-dvpn daemon doctor, then devnet-dvpn agent down --yes again' });
    expect(r.error?.message).toMatch(/^Could not disconnect, so no deposit was closed \(a per-hour deposit keeps billing\)/);
  });
  // The printed line: index.ts rewrites an error whose message daemonErrorCopy / rpcUnavailableCopy match. A raw
  // service failure is turned into its plain copy HERE, so index.ts leaves our message and action alone.
  it('--yes: a raw service failure on disconnect keeps "no deposit was closed" and our action through index.ts', async () => {
    const { daemonErrorCopy } = await import('../../src/core/daemon/link-copy');
    const { rpcUnavailableCopy } = await import('../../src/core/chain/rpc');
    st.session = { ...live };
    st.disconnectThrows = new Error('14 UNAVAILABLE: No connection established. connect ECONNREFUSED /var/lib/dvpnd/client/daemon.sock');
    const r = await run('agent down --yes');
    expect(r.error?.code).toBe('service-down');
    expect(r.error?.message).toMatch(/^Could not disconnect, so no deposit was closed \(a per-hour deposit keeps billing\)\. The VPN service is off\.$/);
    expect(r.error?.action).toBe('devnet-dvpn daemon doctor, then devnet-dvpn agent down --yes again');
    // What index.ts does next: neither rewrite matches, so this line is printed as is.
    expect(daemonErrorCopy(r.error!.message)).toBeNull();
    expect(rpcUnavailableCopy(r.error)).toBeNull();
  });
  it('--yes: a disconnect that throws with no code answers stop-failed', async () => {
    st.session = { ...live };
    st.disconnectThrows = new Error('stop refused');
    const r = await run('agent down --yes');
    expect(r.error?.code).toBe('stop-failed');
  });
  it('a connect that failed after paying: agent down --yes settles the open deposit it left', async () => {
    st.connectResult = { ok: false, error: 'The tunnel did not come up.', code: 'tunnel-failed' };
    const up = await run('agent up --yes');
    expect(up.error?.code).toBe('tunnel-failed');
    // What connection.ts leaves on the chain after such a failure (not modelled here): one open per-GB deposit.
    st.settlements = [{ channel: 'Paid1', mode: 0, status: 'open', refundable: '2000', readyAt: null }];
    const r = await run('agent down --yes');
    expect(st.calls.settle).toBe(1);
    expect(r.data[0]).toMatchObject({ ok: true, signatures: ['Sig1'], readyAt: 1_900_000_000 });
    expect(r.data[0].pending).toEqual([expect.objectContaining({ channel: 'Paid1', status: 'closing' })]);
  });
  it('no wallet: refuses before reading deposits (never "close 0 deposits" while some are open)', async () => {
    st.owner = null;
    st.settlements = [{ channel: 'Gb1', mode: 0, status: 'open', refundable: '1', readyAt: null }];
    const r = await run('agent down');
    // Matched without the CLI name: the UI-CONTROLS.md scanner would list this file as running that command.
    expect(r.error?.code).toBe('no-wallet');
    // First the way off the VPN (needs no wallet), then how to close the deposits.
    expect(r.error?.action).toMatch(/^\S+ disconnect to leave the VPN now; \S+ wallet import <file> \(the wallet that paid\), then \S+ agent down --yes to close the deposits$/);
    expect(r.data).toEqual([]);
    expect(st.calls.disconnect).toBe(0);
  });
  it('nothing left: next is to connect again', async () => {
    const r = await run('agent down --yes');
    expect(r.data[0]).toMatchObject({ spent: null, refundable: '0', next: 'devnet-dvpn agent up --yes to connect again' });
  });
});

describe('agent down while Solana does not answer', () => {
  it('--yes: disconnects, then says the refund waits, and keeps the wish for the app and the next status', async () => {
    st.session = { ...live }; st.chainSilent = true;
    const r = await run('agent down --yes');
    expect(st.calls.disconnect).toBe(1);
    expect(st.order[0]).toBe('disconnect');
    expect(r.error).toMatchObject({ code: 'refund-waiting', action: 'devnet-dvpn settle run --yes' });
    expect(r.error?.message).toMatch(/^Disconnected\. The deposits could not be read or closed, because Solana does not answer\. A per-hour deposit goes on billing until it is closed\./);
    expect(fs.existsSync(path.join(hostDir.dir, 'refund-owed.json'))).toBe(true);
    // The chain is back: the next status starts it, once.
    st.chainSilent = false;
    expect((await run('agent status')).data[0]).toMatchObject({ refundStarted: true });
    expect(st.owedSettled).toBe(1);
  });
  it('the line is printed as it is (error-out.ts does not rewrite it)', async () => {
    const { rpcUnavailableCopy } = await import('../../src/core/chain/rpc');
    st.session = { ...live }; st.chainSilent = true;
    const r = await run('agent down --yes');
    expect(rpcUnavailableCopy(r.error)).toBeNull();
    expect(rpcUnavailableCopy(new Error(SILENT))).not.toBeNull(); // control
  });
  it('without --yes: says the numbers are not known, does nothing', async () => {
    st.session = { ...live }; st.chainSilent = true;
    const r = await run('agent down');
    expect(r.error?.message).toBe('needs --yes');
    expect(r.data[0].what).toMatch(/^Disconnect from NodeA, then close the open deposits\. How many there are is not known now/);
    expect(st.calls.disconnect).toBe(0);
  });
  it('control: with the chain answering, no wish is kept and status starts nothing', async () => {
    st.session = { ...live };
    await run('agent down --yes');
    expect(st.order[0]).toBe('disconnect');
    expect(fs.existsSync(path.join(hostDir.dir, 'refund-owed.json'))).toBe(false);
    expect((await run('agent status')).data[0].refundStarted).toBeUndefined();
    expect(st.owedSettled).toBe(0);
  });
});

describe('agent status', () => {
  it('connected: one line with session, exit IP, SOCKS and next = agent down', async () => {
    st.session = { ...live };
    st.publicIp = { ip: '203.0.113.9', sid: 'S1' };
    const r = await run('agent status');
    expect(r.data).toHaveLength(1);
    expect(r.data[0]).toMatchObject({ ok: true, address: OWNER, connected: true, session: 'S1', exitIp: '203.0.113.9', socks: 'socks5h://127.0.0.1:1080', spent: '0.25', next: 'devnet-dvpn agent down --yes' });
  });
  it('statusNext walks the first run in order', () => {
    const base = { owner: OWNER, live: false, reachable: true, device: 'Dev1' };
    expect(statusNext({ ...base, owner: null, wallet: null })).toMatch(/wallet create --keyfile/);
    expect(statusNext({ ...base, wallet: undefined })).toMatch(/could not be read/);
    expect(statusNext({ ...base, wallet: { ...funded, ready: false, ownerLamports: 0, ownerTdvpn: '0' } as never })).toBe(`send at least 0.02 SOL and tDVPN (enough for one deposit: node price x units) to ${OWNER}, then devnet-dvpn agent up --yes`);
    expect(statusNext({ ...base, reachable: false, wallet: funded as never })).toMatch(/daemon install --yes/);
    expect(statusNext({ ...base, wallet: funded as never })).toBe('devnet-dvpn agent up --yes');
    expect(statusNext({ ...base, live: true, wallet: funded as never })).toBe('devnet-dvpn agent down --yes');
  });
});

// ─── CODE-AUDIT M13 (A): no session, internet blocked (kill switch held) ───
describe('agent: blocked with no session', () => {
  const BOTH = 'devnet-dvpn agent up --yes to reconnect through a server (protection stays), or devnet-dvpn daemon restore-network to go direct (protection off until the next connect)';
  it('agent status: blocked true, next names both ways out', async () => {
    st.internet = false;
    const r = await run('agent status');
    expect(r.data[0]).toMatchObject({ connected: false, blocked: true, next: BOTH });
  });
  it('blocked with a deposit still open: next is the way out of the block, the deposit step follows', async () => {
    st.internet = false;
    st.settlements = [{ channel: 'ChanOpen', node: 'NodeB', mode: 0, escrow: '2000000', status: 'open', refundable: '2000000', readyAt: null }];
    const r = await run('agent status');
    expect(r.data[0]).toMatchObject({ connected: false, blocked: true, next: 'devnet-dvpn daemon restore-network' });
    expect(r.data[0].alsoNext).toMatch(/^then devnet-dvpn agent down/);
  });
  it('negative control: internet answers: no blocked field, next is agent up', async () => {
    const r = await run('agent status');
    expect(r.data[0].blocked).toBeUndefined();
    expect(r.data[0].next).toBe('devnet-dvpn agent up --yes');
  });
  it('a live session is never "blocked" (the probe is not even asked)', async () => {
    st.internet = false;
    st.session = { ...live };
    const r = await run('agent status');
    expect(r.data[0].blocked).toBeUndefined();
  });
  it('agent up out of a block: connects (no second gate) and says blockedBefore', async () => {
    st.internet = false;
    const r = await run('agent up --protocol v2ray --country DE --yes');
    expect(st.calls.connect).toHaveLength(1);
    expect(r.data[0]).toMatchObject({ ok: true, connected: true, blockedBefore: true });
  });
  it('agent up with the internet up: no blockedBefore', async () => {
    const r = await run('agent up --protocol v2ray --country DE --yes');
    expect(r.data[0].blockedBefore).toBeUndefined();
  });
  it('statusNext: blocked with no wallet names restore-network first', () => {
    expect(statusNext({ owner: null, wallet: null, live: false, reachable: true, device: null, blocked: true })).toMatch(/^devnet-dvpn daemon restore-network [(]the internet is blocked[)], then devnet-dvpn wallet create/);
  });
});

// ─── E-1: the preflight's approval shortfall gets a command, not "Raise it in Wallet → Device" ───
describe('agent up: approval below the deposit', () => {
  it("code 'preflight' with fundingBlocker's text: next = device setup --allowance", async () => {
    st.connectResult = { ok: false, error: 'Your spending approval is lower than this deposit. Raise it in Wallet → Device.', code: 'preflight', action: 'Open Wallet' };
    const r = await run('agent up --protocol v2ray --country DE --yes');
    expect(r.error?.code).toBe('preflight');
    expect(r.error?.action).toBe('devnet-dvpn device setup --allowance <N> --yes (N = grant.allowance from "devnet-dvpn device show --json" divided by 1000000, plus the deposit, in tDVPN), then devnet-dvpn agent up --yes');
  });
  it('negative control: another preflight refusal keeps its own next', async () => {
    st.connectResult = { ok: false, error: 'Something else.', code: 'preflight' };
    const r = await run('agent up --protocol v2ray --country DE --yes');
    expect(r.error?.action).toBe('read "error": it names what to change (nothing was paid), then devnet-dvpn agent up --yes'); // sweep 1: not agent status
  });
});

// ─── E-21 (money): an empty value flag is a usage error, never a paid connect ───
describe('agent up: empty value flags', () => {
  for (const line of ['agent up --plan --yes', 'agent up --plan= --yes', 'agent up --node --yes', 'agent up --country= --yes', 'agent up --max-price --yes']) {
    it(`${line}: usage error, nothing connected`, async () => {
      // The real parser: this file's args() has no "=" form.
      const { parseArgs } = await import('../../src/cli/args');
      let r: { error: Error | null } = { error: null };
      try { await agentCmd(parseArgs(line.split(' ')) as never, { json: true, print: () => undefined }); } catch (err) { r = { error: err as Error }; }
      expect(r.error?.message ?? '').toMatch(/needs a value/);
      expect(st.calls.connect).toEqual([]);
    });
  }
});

// ─── E-8 (money): no --max-price = the cheapest band, never the fastest at any price ───
describe('agent up: default price band', () => {
  const dear = (): Record<string, unknown> => node('NodeX', { pricePerGb: '5000000', probe: { ok: true, latencyMs: 5 } }); // 5 tDVPN/GB (5x the cheapest; the wallet holds 10), fastest
  it('no --max-price: a fast server at 5x the price is not picked', async () => {
    st.nodes = [...st.nodes, dear()];
    await run('agent up --yes');
    expect((st.calls.connect[0] as { node: string }).node).toBe('NodeB'); // 1 tDVPN/GB, 20 ms
  });
  it('with --max-price the agent chose its cap: lowest latency under it wins', async () => {
    st.nodes = [...st.nodes, dear()];
    await run('agent up --max-price 100 --yes');
    expect((st.calls.connect[0] as { node: string }).node).toBe('NodeX');
  });
  it('pickPool: offline or lapsed servers never set the floor', async () => {
    const { pickPool } = await import('../../src/cli/agent-cmd');
    const cheapOffline = node('NodeO', { pricePerGb: '1', probe: { ok: false } });
    const lapsed = node('NodeL', { pricePerGb: '1', listingFresh: false });
    const band = pickPool([cheapOffline, lapsed, node('NodeA'), dear()] as never, { basis: 'per_gb', units: 1 }, false);
    expect(band.map((n) => n.address)).toEqual(['NodeA']);
    expect(pickPool([dear()] as never, { basis: 'per_gb', units: 1 }, true)).toHaveLength(1); // a plan: no band
  });
});

// ─── Band M (hub docs/BAND-M-RESULTS.md): the server stops serving ───
describe('agent: no answer from the server (E-35 / E-36)', () => {
  const dep = { channel: 'ChanM', node: 'NodeA', mode: 0, escrow: '1000000', redeemed: '0', status: 'open', readyAt: null, refundable: '1000000' };
  it('E-35 status: exit address == this computer\'s own: connected false, code no-answer, next agent up --yes', async () => {
    st.session = { ...live };
    st.publicIp = { ip: '198.51.100.7', sid: 'S1' }; // the direct address read before the session
    const r = await run('agent status');
    expect(r.data[0]).toMatchObject({ ok: true, connected: false, code: 'no-answer', next: 'devnet-dvpn agent up --yes', alsoNext: 'devnet-dvpn agent down --yes' });
    expect(r.data[0].message).toMatch(/^The VPN session is up, but your traffic is NOT going through the server\./);
    expect(r.data[0].exitIp).toBeUndefined();
    expect(lf.recorded).toEqual([]); // the service still runs this session: the node did not fail
  });
  it('E-36 status: the daemon ended the session ("stopped working"): same answer, deposit safe + refund path', async () => {
    st.settlements = [dep];
    hist.rows = [{ node: 'NodeA', endedAt: Date.now() - 20_000, closeReason: 'the connection to this server stopped working' }];
    const r = await run('agent status');
    expect(r.data[0]).toMatchObject({ connected: false, code: 'no-answer', next: 'devnet-dvpn agent up --yes' });
    expect(r.data[0].message).toMatch(/^No answer from the server, so the VPN connection ended; your traffic is NOT going through it\./);
    expect(r.data[0].message).not.toMatch(/stopped serving/);
    expect(lf.recorded[0]).toEqual(['NodeA', 'no-answer']);
    expect(r.data[0].message).toMatch(/Your deposit is safe: devnet-dvpn agent down --yes closes it and the unused 1 tDVPN is refunded/);
    expect(r.data[0].deposits).toEqual([{ channel: 'ChanM', node: 'NodeA', status: 'open', refundable: '1', readyAt: null }]);
  });
  it('negative controls: a normal exit address stays connected; an old or unrelated end says nothing', async () => {
    st.session = { ...live };
    st.publicIp = { ip: '203.0.113.9', sid: 'S1' };
    expect((await run('agent status')).data[0]).toMatchObject({ connected: true, next: 'devnet-dvpn agent down --yes' });
    st.session = null;
    hist.rows = [{ node: 'NodeA', endedAt: Date.now() - 3 * 3600_000, closeReason: 'the connection to this server stopped working' }];
    expect((await run('agent status')).data[0].code).toBeUndefined();
    hist.rows = [{ node: 'NodeA', endedAt: Date.now() - 5_000, closeReason: 'Disconnected by you' }];
    expect((await run('agent status')).data[0].code).toBeUndefined();
    st.homeIp = null; // home unknown: cannot tell, so never "stopped"
    st.session = { ...live };
    st.publicIp = { ip: '198.51.100.7', sid: 'S1' };
    expect((await run('agent status')).data[0].connected).toBe(true);
  });
  it('E-35 up: a session with the direct address is not reused as connected: it switches to another server, skips the dead one, says so', async () => {
    st.session = { ...live };
    st.publicIp = { ip: '198.51.100.7', sid: 'S1' };
    st.connectResult = { ok: true, data: { ...live, id: 'S2', node: 'NodeB' } };
    const r = await run('agent up --yes');
    expect(r.data[0].reused).toBeUndefined();
    expect((st.calls.connect[0] as { node: string }).node).toBe('NodeB');
    expect(r.data[0]).toMatchObject({ replaced: { node: 'NodeA', code: 'no-answer' } });
    expect(r.data[0].replacedNote).toMatch(/^The VPN session with NodeA did not carry your traffic\. Switched to NodeB\./);
    expect(lf.recorded.some((x) => x[0] === 'NodeA')).toBe(false);
  });
  it('negative control up: a healthy live session is still reused and pays nothing', async () => {
    st.session = { ...live };
    st.publicIp = { ip: '203.0.113.9', sid: 'S1' };
    const r = await run('agent up --yes');
    expect(r.data[0]).toMatchObject({ reused: true, connected: true });
    expect(st.calls.connect).toHaveLength(0);
  });
});

describe('agent: the server refuses after the deposit (E-37)', () => {
  const dep = { channel: 'ChanR', node: 'NodeA', mode: 0, escrow: '1000000', redeemed: '0', status: 'open', readyAt: null, refundable: '1000000' };
  it('a failure with an unknown code after the deposit is node-refused, and the action names the deposit and both ways out', async () => {
    st.connectResult = { ok: false, error: 'Something went wrong. Retry.', code: 'unknown' };
    st.settlements = [dep];
    const r = await run('agent up --node NodeA --yes');
    expect(r.error?.code).toBe('node-refused');
    expect(r.error?.action).toMatch(/^a deposit of 1 tDVPN is open with this server \(ChanR\): devnet-dvpn agent up --yes picks another node \(this server is skipped\), or devnet-dvpn agent down --yes closes it and refunds/);
    expect(lf.recorded).toContainEqual(['NodeA', 'node-refused']);
  });
  it('a closing deposit counts too, with its readyAt', async () => {
    st.connectResult = { ok: false, error: 'x', code: 'unknown' };
    st.settlements = [{ ...dep, status: 'closing', readyAt: 1_900_000_000 }];
    const r = await run('agent up --node NodeA --yes');
    expect(r.error?.action).toMatch(/closes it and refunds the unused part after 2030-03-17T/);
  });
  it('status after it lists the deposit and next is agent down --yes (never agent up, which opens a second one)', async () => {
    st.settlements = [dep];
    const r = await run('agent status');
    expect(r.data[0]).toMatchObject({ connected: false, next: 'devnet-dvpn agent down --yes' });
    expect(r.data[0].deposits).toHaveLength(1);
    st.settlements = [{ ...dep, status: 'closing', readyAt: 1_900_000_000 }];
    expect((await run('agent status')).data[0].next).toMatch(/^devnet-dvpn agent down --yes after 2030-/);
  });
  it('negative controls: no deposit with that server keeps the plain code; a refusal before paying never reads deposits', async () => {
    st.connectResult = { ok: false, error: 'x', code: 'unknown' };
    st.settlements = [{ ...dep, node: 'NodeZ' }];
    expect((await run('agent up --node NodeA --yes')).error?.code).toBe('unknown');
  });
});

describe('agent up over SOCKS: next is one plain command (E-38)', () => {
  it('next has no shell characters; the SOCKS words are in note', async () => {
    st.publicIp = { ip: '203.0.113.9', sid: 'S1', viaProxy: true, directIp: '198.51.100.7' };
    const r = await run('agent up --protocol v2ray --country DE --yes');
    expect(r.data[0].next).toBe('devnet-dvpn agent down --yes');
    expect(String(r.data[0].next)).not.toMatch(/[;()&|<>$`]/);
    expect(String(r.data[0].note)).toMatch(/socks5h:\/\/127\.0\.0\.1:1080/);
  });
});

// ─── agent down while a connect is still on its way ───
describe('agent down: a connect running elsewhere is stopped first', () => {
  beforeEach(() => { elsewhere.running = false; elsewhere.ends = true; elsewhere.leaves = null; elsewhere.onRivals = null; });
  it('it is stopped before the disconnect, and the answer says so', async () => {
    elsewhere.running = true;
    const r = await run('agent down --yes');
    expect(r.data[0]).toMatchObject({ ok: true, stoppedConnect: true });
    expect(st.order.indexOf('stop-other')).toBeGreaterThanOrEqual(0);
    expect(st.order.indexOf('stop-other')).toBeLessThan(st.order.indexOf('disconnect'));
  });
  it('one that came up before the stop landed is ended like any session', async () => {
    elsewhere.running = true; elsewhere.leaves = { ...live };
    await run('agent down --yes');
    expect(st.calls.disconnect).toBe(1);
    expect(st.session).toBeNull();
  });
  it('one that does not stop: a failure, never ok, and nothing is closed', async () => {
    elsewhere.running = true; elsewhere.ends = false;
    expect((await run('agent down --yes')).error).toMatchObject({ code: 'stop-failed' });
    expect(st.calls.disconnect).toBe(0);
  });
  it('control: with none running the answer has no such field', async () => {
    const r = await run('agent down --yes');
    expect(r.data[0]).not.toHaveProperty('stoppedConnect');
  });
  it('agent up asked to stop before it pays: connect is never called', async () => {
    elsewhere.onRivals = () => fs.writeFileSync(path.join(hostDir.dir, 'connect-cancel.json'), JSON.stringify({ pid: process.pid, at: Date.now() }));
    const r = await run('agent up --yes');
    elsewhere.onRivals = null;
    expect(r.error).toMatchObject({ code: 'cancelled' });
    expect(r.error?.message).toMatch(/Nothing was paid/);
    expect(st.calls.connect).toHaveLength(0);
  });
});

// A network that recognises a protocol and cuts it: the suggestion depended on the protocol that was cut.
describe('agent up: the tunnel carried nothing', () => {
  it.each(['tunnel-failed', 'tunnel-dead', 'tunnel-mtu'])('%s: another protocol is named in the message and in next, with a deposit open or not', async (code) => {
    st.connectResult = { ok: false, error: 'The tunnel did not come up.', code };
    st.settlements = [];
    const none = await run('agent up --node NodeB --yes');
    expect(none.error?.message).toMatch(/another protocol/i);
    expect(none.error?.action).toMatch(/--protocol </);
    st.settlements = [{ channel: 'ChanCut', node: 'NodeB', mode: 0, escrow: '2000000', status: 'open', refundable: '2000000', readyAt: null }];
    const open = await run('agent up --node NodeB --yes');
    expect(open.error?.action).toMatch(/^a deposit of 2 tDVPN is open with this (node|server) \(ChanCut\): .*--protocol <another protocol> --yes/);
    expect(open.error?.action).toMatch(/agent down --yes closes it/);
  });
  it('a message that names another protocol already is not repeated; other failures get no such hint', () => {
    const named = 'This network drops large packets. A server with V2Ray or Xray usually works.';
    expect(withProtocolHint(named, 'tunnel-mtu')).toBe(named);
    expect(withProtocolHint('The server is full.', 'node-full')).toBe('The server is full.');
  });
});

// During a cut the service can be too busy to answer: that is neither "no session" nor "the service is off".
describe('agent status: the service did not answer in time', () => {
  beforeEach(() => { elsewhere.unknown = false; });
  it('says that it is not known, and next only asks again', async () => {
    elsewhere.unknown = true;
    st.reachable = false;
    const r = await run('agent status');
    expect(r.data[0]).toMatchObject({ connected: false, sessionUnknown: true, next: 'devnet-dvpn agent status' });
    expect(r.data[0].notKnown).toContain('whether a session runs');
    expect(r.data[0].blocked).toBeUndefined();
    elsewhere.unknown = false;
  });
  it('control: it answered: no such field', async () => {
    const r = await run('agent status');
    expect(r.data[0].sessionUnknown).toBeUndefined();
  });
});

describe('agent status: this wallet connected from another device', () => {
  const taken = (closeReason: string): void => {
    hist.rows = [{ node: 'NodeA', channel: 'ChanO', endedAt: Date.now() - 60_000, closeReason }];
    st.settlements = [{ channel: 'ChanO', node: 'NodeA', mode: 0, escrow: '2000', redeemed: '1', status: 'open', readyAt: null, refundable: '1412' }];
  };
  it('next never takes the connection back or closes the deposit', async () => {
    taken('this wallet connected to this server again elsewhere');
    const r = (await run('agent status')).data[0];
    expect(r).toMatchObject({ connected: false, connectedElsewhere: { node: 'NodeA' }, next: 'devnet-dvpn agent status' });
    expect(String(r.message)).toContain('nothing new was paid');
    expect(String(r.alsoNext)).toContain('ends the other connection');
    expect(r.code).toBeUndefined();
    expect(lf.recorded).toEqual([]);
  });
  it('blocked: the way out of the block', async () => {
    taken('this wallet connected to this server again elsewhere');
    st.internet = false;
    expect((await run('agent status')).data[0]).toMatchObject({ blocked: true, connectedElsewhere: { node: 'NodeA' }, next: 'devnet-dvpn daemon restore-network' });
  });
  it('control: another end: the normal answer', async () => {
    taken('closed by client');
    const r = (await run('agent status')).data[0];
    expect(r.connectedElsewhere).toBeUndefined();
    expect(r.next).toBe('devnet-dvpn agent down --yes');
  });
});
