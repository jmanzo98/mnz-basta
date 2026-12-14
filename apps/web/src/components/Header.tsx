import { Languages, Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useT } from '../lib/i18n';
import { useUi } from '../store/ui';

export function Logo({ className = 'text-2xl' }: { className?: string }) {
  return (
    <span
      role="img"
      className={`inline-flex items-baseline gap-[0.28em] font-display font-bold tracking-tight ${className}`}
      aria-label="MNZ Basta"
    >
      <span aria-hidden className="text-[0.5em] font-semibold tracking-[0.18em] text-muted">
        MNZ
      </span>
      <span aria-hidden>
        BAST<span className="text-accent">A</span>
        <span className="text-danger">!</span>
      </span>
    </span>
  );
}

const iconBtn =
  'inline-flex h-10 w-10 items-center justify-center rounded-2xl text-muted hover:bg-border/40 hover:text-text';

export function Header() {
  const t = useT();
  const { theme, toggleTheme, sound, toggleSound, lang, setLang } = useUi();
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3">
      <Link to="/" data-testid="logo-link">
        <Logo />
      </Link>
      <div className="flex items-center gap-1">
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
