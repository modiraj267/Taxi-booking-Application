import { useState, type ReactNode } from 'react';
import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Badge from '@mui/material/Badge';
import Box from '@mui/material/Box';
import Breadcrumbs from '@mui/material/Breadcrumbs';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import ListSubheader from '@mui/material/ListSubheader';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Popover from '@mui/material/Popover';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import {
  Activity,
  Ban,
  BarChart3,
  Bell,
  CarFront,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  Moon,
  PieChart,
  Server,
  Settings,
  ShieldCheck,
  Sun,
  Trash2,
  UserCheck,
  UserCog,
  Users,
} from 'lucide-react';
import { adminApi, SWAGGER_URL } from '../services/api';
import type { AdminUser, AuditLogItem } from '../types';

export type AdminPageId =
  | 'dashboard'
  | 'users'
  | 'customers'
  | 'drivers'
  | 'blocked'
  | 'suspended'
  | 'deleted'
  | 'sessions'
  | 'auth-activity'
  | 'admins'
  | 'roles'
  | 'audit-logs'
  | 'report-registrations'
  | 'report-status'
  | 'system-health'
  | 'settings'
  | 'profile';

interface NavItem {
  id: AdminPageId;
  label: string;
  icon: ReactNode;
  permission?: string;
}

const NAV_SECTIONS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'OVERVIEW',
    items: [{ id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} />, permission: 'dashboard.read' }],
  },
  {
    title: 'USER MANAGEMENT',
    items: [
      { id: 'users', label: 'All Users', icon: <Users size={18} />, permission: 'users.read' },
      { id: 'customers', label: 'Customers', icon: <UserCheck size={18} />, permission: 'customers.read' },
      { id: 'drivers', label: 'Drivers', icon: <CarFront size={18} />, permission: 'drivers.read' },
      { id: 'blocked', label: 'Blocked Accounts', icon: <Ban size={18} />, permission: 'users.read' },
      { id: 'suspended', label: 'Suspended Accounts', icon: <Clock size={18} />, permission: 'users.read' },
      { id: 'deleted', label: 'Deleted Accounts', icon: <Trash2 size={18} />, permission: 'users.read' },
    ],
  },
  {
    title: 'SECURITY',
    items: [
      { id: 'sessions', label: 'Active Sessions', icon: <KeyRound size={18} />, permission: 'sessions.read' },
      { id: 'auth-activity', label: 'Auth Activity', icon: <Activity size={18} />, permission: 'audit_logs.read' },
      { id: 'admins', label: 'Admin Users', icon: <UserCog size={18} />, permission: 'admins.read' },
      { id: 'roles', label: 'Roles & Permissions', icon: <ShieldCheck size={18} />, permission: 'roles.read' },
      { id: 'audit-logs', label: 'Audit Logs', icon: <FileText size={18} />, permission: 'audit_logs.read' },
    ],
  },
  {
    title: 'REPORTS',
    items: [
      { id: 'report-registrations', label: 'Registration Reports', icon: <BarChart3 size={18} />, permission: 'reports.read' },
      { id: 'report-status', label: 'Account Status Reports', icon: <PieChart size={18} />, permission: 'reports.read' },
    ],
  },
  {
    title: 'SYSTEM',
    items: [
      { id: 'system-health', label: 'System Health', icon: <Server size={18} />, permission: 'system_health.read' },
      { id: 'settings', label: 'Settings', icon: <Settings size={18} />, permission: 'settings.read' },
    ],
  },
  {
    title: 'ACCOUNT',
    items: [{ id: 'profile', label: 'My Profile', icon: <UserCog size={18} /> }],
  },
];

export function AdminLayout({
  admin,
  activePage,
  onNavigate,
  themeMode,
  onToggleTheme,
  onLogout,
  children,
}: {
  admin: AdminUser;
  activePage: AdminPageId;
  onNavigate: (page: AdminPageId) => void;
  themeMode: 'light' | 'dark';
  onToggleTheme: () => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifAnchor, setNotifAnchor] = useState<HTMLElement | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [recentEvents, setRecentEvents] = useState<AuditLogItem[]>([]);

  const drawerWidth = collapsed && !isMobile ? 74 : 258;
  const perms = new Set(admin.permissions ?? []);

  const visibleSections = NAV_SECTIONS.map((s) => ({
    ...s,
    items: s.items.filter((i) => !i.permission || perms.has(i.permission)),
  })).filter((s) => s.items.length > 0);

  const activeItem = NAV_SECTIONS.flatMap((s) => s.items).find((i) => i.id === activePage);

  const openNotifications = (el: HTMLElement) => {
    setNotifAnchor(el);
    if (perms.has('audit_logs.read')) {
      adminApi
        .listAuditLogs({ page: 1, pageSize: 6 })
        .then((r) => setRecentEvents(r.items))
        .catch(() => undefined);
    }
  };

  const drawerContent = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Stack direction="row" alignItems="center" justifyContent={collapsed && !isMobile ? 'center' : 'space-between'} sx={{ px: 2, minHeight: 64 }}>
        {(!collapsed || isMobile) && (
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: 1.5,
                bgcolor: 'primary.main',
                color: 'primary.contrastText',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
              }}
            >
              T
            </Box>
            <Box>
              <Typography variant="subtitle2" sx={{ lineHeight: 1.15 }}>
                Taxi Ops
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Enterprise Admin
              </Typography>
            </Box>
          </Stack>
        )}
        {!isMobile && (
          <IconButton size="small" onClick={() => setCollapsed((c) => !c)} aria-label="Toggle sidebar">
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </IconButton>
        )}
      </Stack>
      <Divider />
      <Box sx={{ flex: 1, overflowY: 'auto', px: 1, py: 1 }}>
        {visibleSections.map((section) => (
          <List
            key={section.title}
            dense
            subheader={
              !collapsed || isMobile ? (
                <ListSubheader
                  disableSticky
                  sx={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.08em', lineHeight: '28px', bgcolor: 'transparent' }}
                >
                  {section.title}
                </ListSubheader>
              ) : undefined
            }
            sx={{ py: 0.5 }}
          >
            {section.items.map((item) => {
              const active = item.id === activePage;
              const btn = (
                <ListItemButton
                  key={item.id}
                  selected={active}
                  onClick={() => {
                    onNavigate(item.id);
                    if (isMobile) setMobileOpen(false);
                  }}
                  sx={{
                    borderRadius: 1.5,
                    mb: 0.25,
                    justifyContent: collapsed && !isMobile ? 'center' : 'flex-start',
                  }}
                >
                  <ListItemIcon sx={{ minWidth: collapsed && !isMobile ? 0 : 32, color: active ? 'primary.main' : 'text.secondary' }}>
                    {item.icon}
                  </ListItemIcon>
                  {(!collapsed || isMobile) && (
                    <ListItemText primary={item.label} primaryTypographyProps={{ fontSize: '0.84rem', fontWeight: active ? 600 : 500, noWrap: true }} />
                  )}
                </ListItemButton>
              );
              return collapsed && !isMobile ? (
                <Tooltip key={item.id} title={item.label} placement="right">
                  <span>{btn}</span>
                </Tooltip>
              ) : (
                btn
              );
            })}
          </List>
        ))}
      </Box>
      <Divider />
      <Box sx={{ p: 1.25 }}>
        <ListItemButton onClick={onLogout} sx={{ borderRadius: 1.5, justifyContent: collapsed && !isMobile ? 'center' : 'flex-start' }}>
          <ListItemIcon sx={{ minWidth: collapsed && !isMobile ? 0 : 32, color: 'error.main' }}>
            <LogOut size={16} />
          </ListItemIcon>
          {(!collapsed || isMobile) && <ListItemText primary="Logout" primaryTypographyProps={{ fontSize: '0.85rem', color: 'error.main', fontWeight: 600 }} />}
        </ListItemButton>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <Drawer
        variant={isMobile ? 'temporary' : 'permanent'}
        open={isMobile ? mobileOpen : true}
        onClose={() => setMobileOpen(false)}
        sx={{
          width: isMobile ? 0 : drawerWidth,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: drawerWidth,
            boxSizing: 'border-box',
            borderRight: `1px solid ${theme.palette.divider}`,
          },
        }}
      >
        {drawerContent}
      </Drawer>

      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: 'background.paper' }}>
          <Toolbar sx={{ justifyContent: 'space-between', gap: 1 }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              {isMobile && (
                <IconButton onClick={() => setMobileOpen(true)} aria-label="Open menu">
                  <MenuIcon size={20} />
                </IconButton>
              )}
              <Breadcrumbs>
                <Typography variant="body2" color="text.secondary">
                  Taxi Ops
                </Typography>
                <Typography variant="body2" fontWeight={600} color="text.primary">
                  {activeItem?.label ?? 'Dashboard'}
                </Typography>
              </Breadcrumbs>
            </Stack>
            <Stack direction="row" spacing={0.75} alignItems="center">
              <Tooltip title="Recent administrative events">
                <IconButton size="small" onClick={(e) => openNotifications(e.currentTarget)}>
                  <Badge color="warning" variant="dot" invisible={recentEvents.length === 0}>
                    <Bell size={18} />
                  </Badge>
                </IconButton>
              </Tooltip>
              <Tooltip title="Swagger API Documentation">
                <IconButton component="a" href={SWAGGER_URL} target="_blank" rel="noreferrer" size="small">
                  <ExternalLink size={18} />
                </IconButton>
              </Tooltip>
              <Tooltip title={`Switch to ${themeMode === 'light' ? 'dark' : 'light'} mode`}>
                <IconButton onClick={onToggleTheme} size="small">
                  {themeMode === 'light' ? <Moon size={18} /> : <Sun size={18} />}
                </IconButton>
              </Tooltip>
              <IconButton onClick={(e) => setMenuAnchor(e.currentTarget)} sx={{ p: 0.5 }}>
                <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: '0.78rem', fontWeight: 700 }}>
                  {admin.fullName.slice(0, 2).toUpperCase()}
                </Avatar>
              </IconButton>
            </Stack>
          </Toolbar>
        </AppBar>

        <Popover
          open={Boolean(notifAnchor)}
          anchorEl={notifAnchor}
          onClose={() => setNotifAnchor(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        >
          <Box sx={{ width: 320, p: 2 }}>
            <Typography variant="subtitle2" mb={1}>Recent Admin Events</Typography>
            {recentEvents.length === 0 ? (
              <Typography variant="caption" color="text.secondary">
                {perms.has('audit_logs.read') ? 'No recent events.' : 'Audit permission required.'}
              </Typography>
            ) : (
              <Stack spacing={1}>
                {recentEvents.map((e) => (
                  <Box key={e.id} sx={{ pb: 0.75, borderBottom: 1, borderColor: 'divider' }}>
                    <Typography variant="caption" fontWeight={700}>{e.action}</Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {new Date(e.createdAt).toLocaleString()}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            )}
          </Box>
        </Popover>

        <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
          <Box sx={{ px: 2, py: 1 }}>
            <Typography variant="body2" fontWeight={600}>{admin.fullName}</Typography>
            <Typography variant="caption" color="text.secondary">{admin.role}</Typography>
          </Box>
          <Divider />
          <MenuItem onClick={() => { setMenuAnchor(null); onNavigate('profile'); }}>My Profile</MenuItem>
          <MenuItem onClick={() => { setMenuAnchor(null); onLogout(); }} sx={{ color: 'error.main' }}>Logout</MenuItem>
        </Menu>

        <Box component="main" sx={{ flex: 1, p: { xs: 2, md: 3 }, maxWidth: 1480, width: '100%', mx: 'auto' }}>
          {children}
        </Box>
      </Box>
    </Box>
  );
}
