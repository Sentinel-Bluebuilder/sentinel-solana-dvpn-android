// ─── Q0544: config writes that a power cut cannot leave empty or cut ───
// The new text goes to <file>.new in the same folder, is flushed to disk, then renamed over the file
// (atomic on one filesystem), and the folder is flushed so the rename itself survives.
import fs from 'node:fs';
import path from 'node:path';
import { log } from '../logger';

export function writeConfigAtomic(file: string, text: string): void {
  const tmp = `${file}.new`;
  const fd = fs.openSync(tmp, 'w', 0o600);
  try {
    fs.writeSync(fd, text, null, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, file);
  try {
    const dir = fs.openSync(path.dirname(file), 'r');
    try { fs.fsyncSync(dir); } finally { fs.closeSync(dir); }
  } catch (err) {
    log.warn('config folder not synced after the rename (the file itself is)', { err: (err as Error).message });
  }
}
