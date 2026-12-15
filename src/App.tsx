import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BsbPlatformProvider } from './context/BsbPlatformContext';
import { ThemeProvider } from './context/ThemeContext';
import { RouterProvider, usePathname } from './lib/router';
import AdminPage from './pages/AdminPage';
import BuyerPortalPage from './pages/BuyerPortalPage';
import EdukasiPage from './pages/EdukasiPage';
import PublicHomePage from './pages/HomePage';
import MasukPortalPage from './pages/MasukPage';
import PerumahanPage from './pages/PerumahanPage';
import WorkerFormPublicPage from './pages/WorkerFormPublicPage';

function ActiveRouteView() {
  const pathname = usePathname();
  const normalized = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');

  if (normalized === '/edukasi') return <EdukasiPage />;
  if (normalized === '/masuk') return <MasukPortalPage />;
  if (normalized === '/pembeli') return <BuyerPortalPage />;
  if (normalized === '/perumahan') return <PerumahanPage />;
  if (normalized === '/admin') return <AdminPage />;
  if (normalized === '/form-pekerja-bsb') return <WorkerFormPublicPage />;
  return <PublicHomePage />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <BsbPlatformProvider>
          <RouterProvider>
            <ActiveRouteView />
          </RouterProvider>
        </BsbPlatformProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
