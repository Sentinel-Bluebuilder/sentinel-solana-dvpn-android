// ─── The Android entry point shares the app's language (rc.4 smoke) ───
// Without it snapshot().language stays empty and the screens never load a language file (German saved, English shown).
// It must NOT use main/language.ts: that loads files with import.meta.glob, which the esbuild bundle of this process
// lacks; the first attempt crashed the engine at start ("import_meta.glob is not a function").
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const main = readFileSync(join(__dirname, '../../../src/android/main.ts'), 'utf8');
const mod = readFileSync(join(__dirname, '../../../src/android/phone-language.ts'), 'utf8');

describe('android main: language', () => {
  it('starts the phone language after initRuntime, with the phone\'s own locale, and logs a failed start', () => {
    expect(main).toContain("import { startPhoneLanguage } from './phone-language'");
    expect(main.indexOf('initRuntime({')).toBeLessThan(main.indexOf('startPhoneLanguage('));
    expect(main).toContain('Intl.DateTimeFormat().resolvedOptions().locale');
    expect(main).toContain("log.warn('language start failed'");
  });
  it('never imports the file-loading main/language.ts or the catalogue loader (import.meta.glob)', () => {
    expect(main).not.toMatch(/from '\.\.\/main\/language'/);
    for (const src of [main, mod]) { expect(src).not.toMatch(/shared\/i18n\/catalogs/); expect(src).not.toMatch(/import\.meta\.glob\(/); }
  });
  it('shares the resolved language through the state and follows a settings change', () => {
    expect(mod).toContain('resolveLanguage(saved, phoneLanguages)');
    expect(mod).toMatch(/patch\(\{ language:/);
    expect(mod).toContain('onSettingsChanged');
  });
});