import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { RefreshCw } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useToast } from '../../components/common/ToastProvider';
import { adminApi } from '../../services/api';
import type { SessionListItem } from '../../types';

export function SessionsPage({ permissions }: { permissions: readonly string[] }) {
  const { notify } = useToast();
  const [items, setItems] = useState<SessionListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [appType, setAppType] = useState('ALL');
  const [activeOnly, setActiveOnly] = useState('true');
  const [error, setError] = useState<string | null>(null);

  const canRevoke = permissions.includes('sessions.revoke');

  const load = useCallback(() => {
    setError(null);
    adminApi
      .listSessions({ page: page + 1, pageSize: 20, appType, activeOnly })
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load sessions'));
  }, [page, appType, activeOnly]);

  useEffect(() => {
    load();
  }, [load]);

  const revoke = async (s: SessionListItem) => {
    try {
      await adminApi.revokeSession(s.id, { type: s.type, reason: 'Revoked from Sessions console' });
      notify('Session revoked.');
      load();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Failed to revoke session', 'error');
    }
  };

  return (
    <Stack spacing={2.5}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Box>
          <Typography variant="h4">Active Sessions</Typography>
          <Typography variant="body2" color="text.secondary">Centralized Customer, Driver, and Admin session monitoring.</Typography>
        </Box>
        <Button size="small" variant="outlined" startIcon={<RefreshCw size={15} />} onClick={load}>Refresh</Button>
      </Stack>

      <Paper sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Application</InputLabel>
            <Select label="Application" value={appType} onChange={(e) => { setAppType(e.target.value); setPage(0); }}>
              <MenuItem value="ALL">All Apps</MenuItem>
              <MenuItem value="CUSTOMER">Customer</MenuItem>
              <MenuItem value="DRIVER">Driver</MenuItem>
              <MenuItem value="ADMIN">Admin</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>State</InputLabel>
            <Select label="State" value={activeOnly} onChange={(e) => { setActiveOnly(e.target.value); setPage(0); }}>
              <MenuItem value="true">Active Only</MenuItem>
              <MenuItem value="false">Include Revoked</MenuItem>
            </Select>
          </FormControl>
        </Stack>
      </Paper>

      {error && <Alert severity="error">{error}</Alert>}

      <Paper sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Account</TableCell>
              <TableCell>App</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Last Active</TableCell>
              <TableCell>Expires</TableCell>
              <TableCell align="right">Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.length === 0 ? (
              <TableRow><TableCell colSpan={6} align="center" sx={{ py: 4 }}>No sessions found.</TableCell></TableRow>
            ) : (
              items.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600}>{s.accountLabel}</Typography>
                    <Typography variant="caption" color="text.secondary">{s.id.slice(0, 8)}…</Typography>
                  </TableCell>
                  <TableCell><StatusBadge status={s.appType} /></TableCell>
                  <TableCell><StatusBadge status={s.isActive ? 'ACTIVE' : 'REVOKED'} /></TableCell>
                  <TableCell>{new Date(s.lastActiveAt).toLocaleString()}</TableCell>
                  <TableCell>{new Date(s.expiresAt).toLocaleString()}</TableCell>
                  <TableCell align="right">
                    {s.isActive && canRevoke ? (
                      <Button size="small" color="error" onClick={() => void revoke(s)}>Revoke</Button>
                    ) : '—'}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <TablePagination component="div" count={total} page={page} onPageChange={(_, p) => setPage(p)} rowsPerPage={20} rowsPerPageOptions={[20]} />
      </Paper>
    </Stack>
  );
}
