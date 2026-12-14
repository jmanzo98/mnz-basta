import { create } from 'zustand';

export type Theme = 'light' | 'dark';
export type Lang = 'es' | 'en';

interface Persisted {
  theme?: Theme;
  lang?: Lang;
  sound?: boolean;
}

const KEY = 'basta.ui';

function read(): Persisted {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Persisted;
  } catch {
    return {};
  }
}

function systemDark(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
}

function systemLang(): Lang {
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('en')
    ? 'en'
    : 'es';
}

interface UiState {
  theme: Theme;
  lang: Lang;
  sound: boolean;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
  setLang: (l: Lang) => void;
  toggleSound: () => void;
}

function applyTheme(t: Theme) {
  document.documentElement.classList.toggle('dark', t === 'dark');
}

const initial = read();

export const useUi = create<UiState>((set, get) => {
  const persist = () => {
    const { theme, lang, sound } = get();
    try {
      localStorage.setItem(KEY, JSON.stringify({ theme, lang, sound }));
    } catch {
      /* ignore */
    }
  };
  return {
    theme: initial.theme ?? (systemDark() ? 'dark' : 'light'),
    lang: initial.lang ?? systemLang(),
    sound: initial.sound ?? true,
    setTheme: (theme) => {
      applyTheme(theme);
      set({ theme });
      persist();
    },
    toggleTheme: () => get().setTheme(get().theme === 'dark' ? 'light' : 'dark'),
    setLang: (lang) => {
      document.documentElement.lang = lang;
      set({ lang });
      persist();
    },
    toggleSound: () => {
      set({ sound: !get().sound });
      persist();
    },
  };
});

export function syncUiToDocument(): void {
  const { theme, lang } = useUi.getState();
  applyTheme(theme);
  document.documentElement.lang = lang;
}
