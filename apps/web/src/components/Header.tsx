import { Languages, Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useT } from '../lib/i18n';
import { EndGameButton } from './EndGameButton';
import { Logo } from './Logo';
import { PlayersAdmin } from './PlayersAdmin';
import { useUi } from '../store/ui';

const iconBtn =
  'inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-muted hover:bg-border/40 hover:text-text';

export function Header() {
  const t = useT();
  const { theme, toggleTheme, sound, toggleSound, lang, setLang } = useUi();
  const onHome = useLocation().pathname === '/';
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3">
      {onHome ? (
        <span aria-hidden />
      ) : (
        <Link to="/" data-testid="logo-link">
          <Logo className="text-2xl" />
        </Link>
      )}
      <div className="flex items-center gap-1">
        <PlayersAdmin />
        <EndGameButton />
        <button
          type="button"
          className={`${iconBtn} gap-1 px-2 text-xs font-semibold`}
          style={{ width: 'auto' }}
          onClick={() => setLang(lang === 'es' ? 'en' : 'es')}
          data-testid="lang-toggle"
          aria-label={`${lang.toUpperCase()} · ${t('nav.language')}`}
        >
          <Languages className="h-4 w-4" aria-hidden />
          {lang.toUpperCase()}
        </button>
        <button
          type="button"
          className={iconBtn}
          onClick={toggleSound}
          data-testid="sound-toggle"
          aria-pressed={!sound}
          aria-label={sound ? t('nav.mute') : t('nav.unmute')}
        >
          {sound ? (
            <Volume2 className="h-4 w-4" aria-hidden />
          ) : (
            <VolumeX className="h-4 w-4" aria-hidden />
          )}
        </button>
        <button
          type="button"
          className={iconBtn}
          onClick={toggleTheme}
          data-testid="theme-toggle"
          aria-label={theme === 'dark' ? t('nav.lightMode') : t('nav.darkMode')}
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" aria-hidden />
          ) : (
            <Moon className="h-4 w-4" aria-hidden />
          )}
        </button>
      </div>
    </header>
  );
}
