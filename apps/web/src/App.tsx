import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ConnectionBanner } from './components/ConnectionBanner';
import { Header } from './components/Header';
import { ServerWake } from './components/ServerWake';
import { Toaster } from './components/ui/Toaster';
import { initConnection } from './lib/connection';
import { useT } from './lib/i18n';
import Home from './pages/Home';
import Room from './pages/Room';

const Create = lazy(() => import('./pages/Create'));
const DesignSystem = lazy(() => import('./pages/DesignSystem'));

export default function App() {
  const t = useT();
  useEffect(() => {
    initConnection();
  }, []);
  return (
    <BrowserRouter>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[70] focus:rounded-xl focus:bg-surface focus:px-3 focus:py-2"
      >
        {t('nav.skip')}
      </a>
      <ServerWake />
      <ConnectionBanner />
      <div className="flex min-h-dvh flex-col">
        <Header />
        <div id="main" className="flex-1">
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/create" element={<Create />} />
              <Route path="/design-system" element={<DesignSystem />} />
              <Route path="/room/:code" element={<Room />} />
              <Route path="*" element={<Home />} />
            </Routes>
          </Suspense>
        </div>
        <footer className="px-4 pb-5 pt-2 text-center text-xs text-muted" data-testid="credit">
          {t('footer.credit')} <span className="font-bold">MNZ Studio</span>
        </footer>
      </div>
      <Toaster />
    </BrowserRouter>
  );
}
