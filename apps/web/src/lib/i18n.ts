import { useCallback } from 'react';
import { useUi, type Lang } from '../store/ui';
import { en, es, type Key } from './locales';

const dictionaries: Record<Lang, Record<string, string>> = { es, en };

function interpolate(text: string, params?: Record<string, string | number>): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`));
}

/** Traducción fuera de React (toasts, errores). Cae a español, luego al fallback o la clave. */
export function translate(
  key: string,
  params?: Record<string, string | number>,
  fallback?: string,
  lang: Lang = useUi.getState().lang,
): string {
  const text = dictionaries[lang][key] ?? es[key as Key] ?? fallback ?? key;
  return interpolate(text, params);
}

export type TFn = (key: Key, params?: Record<string, string | number>) => string;

export function useT(): TFn {
  const lang = useUi((s) => s.lang);
  return useCallback<TFn>((key, params) => translate(key, params, undefined, lang), [lang]);
}

export function useLang(): Lang {
  return useUi((s) => s.lang);
}
