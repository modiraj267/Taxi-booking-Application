import { useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { ToastProvider } from './components/common/ToastProvider';
import { AdminLayout, type AdminPageId } from './layouts/AdminLayout';
import { AdminUsersPage } from './pages/AdminUsers/AdminUsersPage';
import { AuditLogsPage } from './pages/AuditLogs/AuditLogsPage';
import { AuthActivityPage } from './pages/AuthenticationActivity/AuthActivityPage';
import { LoginPage } from './pages/Auth/LoginPage';
import { MyProfilePage } from './pages/Auth/MyProfilePage';
import { CustomersPage } from './pages/Customers/CustomersPage';
import { DashboardPage } from './pages/Dashboard/DashboardPage';
import { DriversPage } from './pages/Drivers/DriversPage';
import { ReportsPage } from './pages/Reports/ReportsPage';
import { RolesPage } from './pages/Roles/RolesPage';
import { SessionsPage } from './pages/Sessions/SessionsPage';
import { SettingsPage } from './pages/Settings/SettingsPage';
import { SystemHealthPage } from './pages/SystemHealth/SystemHealthPage';
import { UsersPage } from './pages/Users/UsersPage';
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

  const perms = admin?.permissions ?? [];

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ToastProvider>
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
            {activePage === 'users' && <UsersPage title="All Users" permissions={perms} />}
            {activePage === 'customers' && <CustomersPage permissions={perms} />}
            {activePage === 'drivers' && <DriversPage permissions={perms} />}
            {activePage === 'blocked' && <UsersPage title="Blocked Accounts" presetStatus="BLOCKED" permissions={perms} />}
            {activePage === 'suspended' && <UsersPage title="Suspended Accounts" presetStatus="SUSPENDED" permissions={perms} />}
            {activePage === 'deleted' && <UsersPage title="Deleted Accounts" presetStatus="DELETED" permissions={perms} />}
            {activePage === 'sessions' && <SessionsPage permissions={perms} />}
            {activePage === 'auth-activity' && <AuthActivityPage />}
            {activePage === 'admins' && <AdminUsersPage currentAdminId={admin.id} permissions={perms} />}
            {activePage === 'roles' && <RolesPage />}
            {activePage === 'audit-logs' && <AuditLogsPage />}
            {activePage === 'report-registrations' && <ReportsPage mode="registrations" permissions={perms} />}
            {activePage === 'report-status' && <ReportsPage mode="status" permissions={perms} />}
            {activePage === 'system-health' && <SystemHealthPage />}
            {activePage === 'settings' && <SettingsPage permissions={perms} />}
            {activePage === 'profile' && (
              <MyProfilePage
                admin={admin}
                onLogoutAll={() => {
                  void adminApi.logoutAll().finally(() => setAdmin(null));
                }}
              />
            )}
          </AdminLayout>
        )}
      </ToastProvider>
    </ThemeProvider>
  );
}
