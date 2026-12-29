import { useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { AdminLayout, type AdminPageId } from './layouts/AdminLayout';
import { LoginPage } from './pages/Auth/LoginPage';
import { CustomersPage } from './pages/Customers/CustomersPage';
import { DashboardPage } from './pages/Dashboard/DashboardPage';
import { DriversPage } from './pages/Drivers/DriversPage';
import { adminApi } from './services/api';
import { buildAdminTheme } from './theme';
import type { AdminUser } from './types';

export function App() {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [activePage, setActivePage] = useState<AdminPageId>('dashboard');
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>('light');

  const theme = useMemo(() => buildAdminTheme(themeMode), [themeMode]);

  useEffect(() => {
    adminApi
      .me()
      .then((res) => setAdmin(res.admin))
      .catch(() => setAdmin(null))
      .finally(() => setChecking(false));
  }, []);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {checking ? (
        <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <CircularProgress />
        </Box>
      ) : !admin ? (
        <LoginPage onSuccess={setAdmin} />
      ) : (
        <AdminLayout
          admin={admin}
          activePage={activePage}
          onNavigate={setActivePage}
          themeMode={themeMode}
          onToggleTheme={() => setThemeMode((m) => (m === 'light' ? 'dark' : 'light'))}
          onLogout={() => {
            void adminApi.logout().finally(() => setAdmin(null));
          }}
        >
          {activePage === 'dashboard' && <DashboardPage />}
          {activePage === 'customers' && <CustomersPage />}
          {activePage === 'drivers' && <DriversPage />}
        </AdminLayout>
      )}
    </ThemeProvider>
  );
}
