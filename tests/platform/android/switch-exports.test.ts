// ─── rc.4 wallet-switch exports on Android (src/main/daemon/manager.ts) ───
// The shared wallet code calls stageSwitchDevice / commitSwitch / deviceStateFor / discardHalfFinishedSetup.
// On a phone the engine home is the app's own files and initAndroidDevice keeps the old wallet's home, so there
// is no scratch folder and nothing to leave half done: these answer plainly and Diagnostics never offers the
// "Remove half-finished setup" button.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const src = fs.readFileSync(path.join(__dirname, '../../../src/main/daemon/manager.ts'), 'utf8');
const block = src.slice(src.indexOf('Wallet switch (rc.4 E-55, Android)'), src.indexOf('There is no service to remove on Android'));

describe('manager (Android): rc.4 switch exports', () => {
  it('exports every name the shared wallet code imports', () => {
    for (const name of ['switchHome', 'pendingSwitch', 'stageSwitchDevice', 'commitSwitch', 'halfFinishedSetup', 'deviceStateFor', 'discardHalfFinishedSetup']) {
      expect(block).toContain(`export function ${name}`.replace('export function stageSwitchDevice', 'export async function stageSwitchDevice'));
    }
  });

  it('a phone never has a half-finished setup, a pending switch or anything to remove', () => {
    expect(block).toMatch(/export function pendingSwitch\(\)[\s\S]*?\{\s*return null;/);
    expect(block).toMatch(/export function halfFinishedSetup\([^)]*\): boolean \{\s*return false;/);
    expect(block).toMatch(/export function discardHalfFinishedSetup\(\)[\s\S]*?\{\s*return \{ removed: \[\] \};/);
  });

  it('a switch runs the Android init (it keeps the old wallet\'s home) and records the new device after the restart', () => {
    expect(block).toMatch(/stageSwitchDevice[\s\S]*await initDevice\(owner\)/);
    expect(block).toMatch(/commitSwitch[\s\S]*writeJson\(DEVICE_FILE/);
    expect(src).toMatch(/export async function installService\(_stagedHome\?: string\)/);
  });
});
