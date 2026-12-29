import { useState, type ReactNode } from 'react';
import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Breadcrumbs from '@mui/material/Breadcrumbs';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import {
  CarFront,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Sun,
  Users,
} from 'lucide-react';
import { SWAGGER_URL } from '../services/api';
import type { AdminUser } from '../types';

export type AdminPageId = 'dashboard' | 'customers' | 'drivers';

const NAV_ITEMS: Array<{ id: AdminPageId; label: string; icon: ReactNode }> = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
  { id: 'customers', label: 'Customers', icon: <Users size={18} /> },
  { id: 'drivers', label: 'Drivers', icon: <CarFront size={18} /> },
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
  const drawerWidth = collapsed && !isMobile ? 72 : 244;
  const activeLabel = NAV_ITEMS.find((n) => n.id === activePage)?.label ?? 'Dashboard';

  const content = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Stack direction="row" alignItems="center" justifyContent={collapsed && !isMobile ? 'center' : 'space-between'} sx={{ px: 2, minHeight: 64 }}>
        {(!collapsed || isMobile) && (
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Box
              sx={{
                width: 32,
                height: 32,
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
                Admin Console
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
      <List sx={{ px: 1, py: 1.5, flex: 1 }}>
        {NAV_ITEMS.map((item) => {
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
                mb: 0.5,
                justifyContent: collapsed && !isMobile ? 'center' : 'flex-start',
              }}
            >
              <ListItemIcon sx={{ minWidth: collapsed && !isMobile ? 0 : 34, color: active ? 'primary.main' : 'text.secondary' }}>
                {item.icon}
              </ListItemIcon>
              {(!collapsed || isMobile) && (
                <ListItemText primary={item.label} primaryTypographyProps={{ fontSize: '0.88rem', fontWeight: active ? 600 : 500 }} />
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
      <Divider />
      <Box sx={{ p: 1.5 }}>
        {(!collapsed || isMobile) && (
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1 }}>
            <Avatar sx={{ width: 32, height: 32, bgcolor: 'secondary.main', fontSize: '0.8rem' }}>
              {admin.fullName.slice(0, 2).toUpperCase()}
            </Avatar>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="body2" fontWeight={600} noWrap>
                {admin.fullName}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap display="block">
                {admin.role}
              </Typography>
            </Box>
          </Stack>
        )}
        <ListItemButton onClick={onLogout} sx={{ borderRadius: 1.5, justifyContent: collapsed && !isMobile ? 'center' : 'flex-start' }}>
          <ListItemIcon sx={{ minWidth: collapsed && !isMobile ? 0 : 32 }}>
            <LogOut size={16} />
          </ListItemIcon>
          {(!collapsed || isMobile) && <ListItemText primary="Sign out" primaryTypographyProps={{ fontSize: '0.86rem' }} />}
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
        {content}
      </Drawer>

      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: 'background.paper' }}>
          <Toolbar sx={{ justifyContent: 'space-between' }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              {isMobile && (
                <IconButton onClick={() => setMobileOpen(true)} aria-label="Open menu">
                  <Menu size={20} />
                </IconButton>
              )}
              <Breadcrumbs>
                <Typography variant="body2" color="text.secondary">
                  Taxi Ops
                </Typography>
                <Typography variant="body2" fontWeight={600} color="text.primary">
                  {activeLabel}
                </Typography>
              </Breadcrumbs>
            </Stack>
            <Stack direction="row" spacing={1}>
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
            </Stack>
          </Toolbar>
        </AppBar>
        <Box component="main" sx={{ flex: 1, p: { xs: 2, md: 3 }, maxWidth: 1400, width: '100%', mx: 'auto' }}>
          {children}
        </Box>
      </Box>
    </Box>
  );
}
