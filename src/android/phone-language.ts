// ─── The language on the phone (rc.4 smoke) ───
// The screens load their own language files (Vite, in the web view) and follow snapshot().language. The shared
// main/language.ts also loads the files for main's own sentences, through import.meta.glob, which the esbuild
// bundle of this process does not have (it crashed the engine at start). So here: decide the language the same
// way (saved choice, else the phone's, else English) and share it; main's own sentences stay English on the
// phone in this release (named in the release notes).
import { resolveLanguage } from '../shared/i18n';
import { findLanguage } from '../shared/i18n/languages';
import { getSettings, onSettingsChanged } from '../main/system/settings';
import { patch } from '../main/app-state';

let saved: string | null = null;

function share(phoneLanguages: readonly string[]): void {
  saved = getSettings().language;
  const want = resolveLanguage(saved, phoneLanguages);
  patch({ language: findLanguage(want) ? want : 'en' });
}

export function startPhoneLanguage(phoneLanguages: readonly string[]): void {
  share(phoneLanguages);
  onSettingsChanged((s) => { if (s.language !== saved) share(phoneLanguages); });
}