import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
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
import type { AuditLogItem } from '../../types';

export function AuditLogsPage() {
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    adminApi
      .listAuditLogs({ page: page + 1, pageSize: 25, search })
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load audit logs'));
  }, [page, search]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <Stack spacing={2.5}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Box>
          <Typography variant="h4">Audit Logs</Typography>
          <Typography variant="body2" color="text.secondary">
            Append-only log of administrative actions, restrictions, deletions, exports, and security changes.
          </Typography>
        </Box>
        <Button size="small" variant="outlined" startIcon={<RefreshCw size={15} />} onClick={load}>Refresh</Button>
      </Stack>

      <Paper sx={{ p: 2 }}>
        <TextField size="small" fullWidth placeholder="Search action, actor ID, target ID, or reason" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
      </Paper>

      {error && <Alert severity="error">{error}</Alert>}

      <Paper sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Action</TableCell>
              <TableCell>Actor</TableCell>
              <TableCell>Scope</TableCell>
              <TableCell>Target</TableCell>
              <TableCell>Reason</TableCell>
              <TableCell>Time</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.length === 0 ? (
              <TableRow><TableCell colSpan={6} align="center" sx={{ py: 4 }}>No audit entries yet.</TableCell></TableRow>
            ) : (
              items.map((a) => (
                <TableRow key={a.id}>
                  <TableCell><Typography variant="caption" fontWeight={700}>{a.action}</Typography></TableCell>
                  <TableCell>{a.actorRole ?? a.actorType ?? 'SYSTEM'} ({a.actorId.slice(0, 8)})</TableCell>
                  <TableCell>{a.scope ? <StatusBadge status={a.scope} /> : '—'}</TableCell>
                  <TableCell>{a.targetId ? a.targetId.slice(0, 8) : '—'}</TableCell>
                  <TableCell>{a.reason ?? '—'}</TableCell>
                  <TableCell>{new Date(a.createdAt).toLocaleString()}</TableCell>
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
