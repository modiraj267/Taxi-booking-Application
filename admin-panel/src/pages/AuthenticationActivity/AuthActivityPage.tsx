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
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { RefreshCw } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { adminApi } from '../../services/api';
import type { AuthEventItem } from '../../types';

export function AuthActivityPage() {
  const [items, setItems] = useState<AuthEventItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [appType, setAppType] = useState('ALL');
  const [outcome, setOutcome] = useState('ALL');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    adminApi
      .listAuthEvents({ page: page + 1, pageSize: 25, appType, outcome, search })
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load authentication events'));
  }, [page, appType, outcome, search]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <Stack spacing={2.5}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Box>
          <Typography variant="h4">Authentication Activity</Typography>
          <Typography variant="body2" color="text.secondary">
            Security telemetry for OTP, login, session, and restriction events (OTP codes and tokens are never stored).
          </Typography>
        </Box>
        <Button size="small" variant="outlined" startIcon={<RefreshCw size={15} />} onClick={load}>Refresh</Button>
      </Stack>

      <Paper sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
          <TextField size="small" placeholder="Search user ID, masked phone, or reason" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} sx={{ flex: 1 }} />
          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel>App</InputLabel>
            <Select label="App" value={appType} onChange={(e) => { setAppType(e.target.value); setPage(0); }}>
              <MenuItem value="ALL">All</MenuItem>
              <MenuItem value="CUSTOMER">Customer</MenuItem>
              <MenuItem value="DRIVER">Driver</MenuItem>
              <MenuItem value="ADMIN">Admin</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel>Outcome</InputLabel>
            <Select label="Outcome" value={outcome} onChange={(e) => { setOutcome(e.target.value); setPage(0); }}>
              <MenuItem value="ALL">All</MenuItem>
              <MenuItem value="SUCCESS">Success</MenuItem>
              <MenuItem value="FAILURE">Failure</MenuItem>
            </Select>
          </FormControl>
        </Stack>
      </Paper>

      {error && <Alert severity="error">{error}</Alert>}

      <Paper sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Event</TableCell>
              <TableCell>App</TableCell>
              <TableCell>Outcome</TableCell>
              <TableCell>Account / Phone</TableCell>
              <TableCell>Reason</TableCell>
              <TableCell>Time</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.length === 0 ? (
              <TableRow><TableCell colSpan={6} align="center" sx={{ py: 4 }}>No authentication events recorded.</TableCell></TableRow>
            ) : (
              items.map((e) => (
                <TableRow key={e.id}>
                  <TableCell><Typography variant="caption" fontWeight={700}>{e.eventType}</Typography></TableCell>
                  <TableCell><StatusBadge status={e.appType} /></TableCell>
                  <TableCell><StatusBadge status={e.outcome} /></TableCell>
                  <TableCell>{e.maskedPhone ?? e.userId?.slice(0, 8) ?? '—'}</TableCell>
                  <TableCell>{e.reason ?? '—'}</TableCell>
                  <TableCell>{new Date(e.createdAt).toLocaleString()}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <TablePagination component="div" count={total} page={page} onPageChange={(_, p) => setPage(p)} rowsPerPage={25} rowsPerPageOptions={[25]} />
      </Paper>
    </Stack>
  );
}
