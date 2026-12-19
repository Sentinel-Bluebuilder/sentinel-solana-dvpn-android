// ─── Daemon home migration (platform row): Windows moves the pre-cb33 ProgramData home. ───
// Android's home has always been the app's own files (files/sentinel-dvpn/c0), so there is nothing to move.
import type { HomeView } from '../../core/daemon/migrate-home';

export interface MigrateOptions {
  dvpnd: string;
  legacyDvpnd?: string;
  programData?: string;
}

export type MigrateResult =
  | { status: 'skipped'; reason: string }
  | { status: 'migrated'; from: string; to: string; device?: string; log: string[] }
  | { status: 'failed'; step: string; error: string; log: string[] };

export function legacyOwner(_view: HomeView): string | null {
  return null;
}

export async function runHomeMigration(_opts: MigrateOptions): Promise<MigrateResult> {
  return { status: 'skipped', reason: 'Android keeps the VPN engine home in the app files; nothing to move.' };
}
