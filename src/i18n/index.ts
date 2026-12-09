import { getLocales } from 'expo-localization';
import { useCallback } from 'react';

import { useSettings } from '@/store/settings';
import { en } from './en';
import { Dict, fr } from './fr';

export type TKey = keyof Dict;
export type Lang = 'fr' | 'en';

const dicts: Record<Lang, Dict> = { fr, en };

export function resolveLang(pref: 'system' | Lang): Lang {
  if (pref !== 'system') return pref;
  const code = getLocales()[0]?.languageCode;
  return code === 'fr' ? 'fr' : 'en';
}

export function translate(lang: Lang, key: TKey, params?: Record<string, string | number>) {
  let s = dicts[lang][key] ?? fr[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Non-hook access (background tasks, notifications). */
export function tStatic(key: TKey, params?: Record<string, string | number>) {
  return translate(resolveLang(useSettings.getState().language), key, params);
}

export function useI18n() {
  const pref = useSettings((s) => s.language);
  const lang = resolveLang(pref);
  const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
  const t = useCallback(
    (key: TKey, params?: Record<string, string | number>) => translate(lang, key, params),
    [lang],
  );
  return { t, lang, locale };
}
