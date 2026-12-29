import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Download, RefreshCw } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useToast } from '../../components/common/ToastProvider';
import { UserDetailDrawer } from '../../components/dialogs/UserDetailDrawer';
import { adminApi } from '../../services/api';
import type { UserListItem } from '../../types';

export function UsersPage({
  title = 'All Users',
  presetStatus,
  permissions,
}: {
  title?: string;
  presetStatus?: 'BLOCKED' | 'SUSPENDED' | 'DELETED';
  permissions: readonly string[];
}) {
  const { notify } = useToast();
  const [items, setItems] = useState<UserListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('ALL');
  const [status, setStatus] = useState<string>(presetStatus ?? 'ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState<'BLOCK' | 'UNBLOCK' | 'SOFT_DELETE' | 'RESTORE' | 'REVOKE_SESSIONS' | null>(null);
  const [bulkReason, setBulkReason] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);

  const can = (p: string) => permissions.includes(p);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    const req =
      presetStatus === 'BLOCKED'
        ? adminApi.listBlockedUsers({ page: page + 1, pageSize, search })
        : presetStatus === 'SUSPENDED'
          ? adminApi.listSuspendedUsers({ page: page + 1, pageSize, search })
          : presetStatus === 'DELETED'
            ? adminApi.listDeletedUsers({ page: page + 1, pageSize, search })
            : adminApi.listUsers({ page: page + 1, pageSize, search, role, status });

    req
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
        setSelected([]);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load users'))
      .finally(() => setLoading(false));
  }, [page, pageSize, search, role, status, presetStatus]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const toggleAll = (checked: boolean) => {
    setSelected(checked ? items.map((u) => u.id) : []);
  };

  const toggleOne = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const runBulk = async () => {
    if (!bulkAction || bulkReason.trim().length < 3) return;
    setBulkBusy(true);
    try {
      const res = await adminApi.bulkAction({
        userIds: selected,
        action: bulkAction,
        scope: 'GLOBAL',
        reason: bulkReason.trim(),
      });
      notify(res.message, res.data.failedCount > 0 ? 'warning' : 'success');
      setBulkAction(null);
      setBulkReason('');
      load();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Bulk action failed', 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <Stack spacing={2.5}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={1}>
        <Box>
          <Typography variant="h4">{title}</Typography>
          <Typography variant="body2" color="text.secondary">
            {total.toLocaleString()} account(s) matched. Click any row for full lifecycle controls.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          {can('reports.export') && (
            <Button
              size="small"
              variant="outlined"
              startIcon={<Download size={15} />}
              component="a"
              href={adminApi.exportUsersCsvUrl({ role, status: presetStatus ?? status })}
              target="_blank"
              rel="noreferrer"
            >
              Export CSV
            </Button>
          )}
          <Button size="small" variant="outlined" startIcon={<RefreshCw size={15} />} onClick={load}>
            Refresh
          </Button>
        </Stack>
      </Stack>

      <Paper sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
          <TextField
            size="small"
            placeholder="Search name, email, phone, or ID"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            sx={{ flex: 1 }}
          />
          {!presetStatus && (
            <>
              <FormControl size="small" sx={{ minWidth: 140 }}>
                <InputLabel>Role</InputLabel>
                <Select label="Role" value={role} onChange={(e) => { setRole(e.target.value); setPage(0); }}>
                  <MenuItem value="ALL">All Roles</MenuItem>
                  <MenuItem value="CUSTOMER">Customer</MenuItem>
                  <MenuItem value="DRIVER">Driver</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel>Status</InputLabel>
                <Select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
                  <MenuItem value="ALL">Active / Restricted</MenuItem>
                  <MenuItem value="ACTIVE">Active</MenuItem>
                  <MenuItem value="BLOCKED">Blocked</MenuItem>
                  <MenuItem value="SUSPENDED">Suspended</MenuItem>
                  <MenuItem value="DELETED">Deleted</MenuItem>
                </Select>
              </FormControl>
            </>
          )}
        </Stack>
      </Paper>

      {selected.length > 0 && (
        <Paper sx={{ p: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="body2" fontWeight={600}>
            {selected.length} selected
          </Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {can('sessions.revoke') && <Button size="small" variant="outlined" onClick={() => setBulkAction('REVOKE_SESSIONS')}>Revoke Sessions</Button>}
            {can('users.block') && presetStatus !== 'DELETED' && <Button size="small" variant="outlined" color="error" onClick={() => setBulkAction('BLOCK')}>Block</Button>}
            {can('users.unblock') && presetStatus === 'BLOCKED' && <Button size="small" variant="outlined" color="success" onClick={() => setBulkAction('UNBLOCK')}>Unblock</Button>}
            {can('users.delete') && presetStatus !== 'DELETED' && <Button size="small" variant="contained" color="error" onClick={() => setBulkAction('SOFT_DELETE')}>Soft Delete</Button>}
            {can('users.restore') && presetStatus === 'DELETED' && <Button size="small" variant="contained" color="success" onClick={() => setBulkAction('RESTORE')}>Restore</Button>}
          </Stack>
        </Paper>
      )}

      {error && <Alert severity="error">{error}</Alert>}

      <Paper sx={{ overflowX: 'auto' }}>
        {loading && items.length === 0 ? (
          <Stack spacing={1} sx={{ p: 2 }}>
            {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} height={42} />)}
          </Stack>
        ) : (
          <>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={items.length > 0 && selected.length === items.length}
                      indeterminate={selected.length > 0 && selected.length < items.length}
                      onChange={(e) => toggleAll(e.target.checked)}
                    />
                  </TableCell>
                  <TableCell>User</TableCell>
                  <TableCell>Mobile</TableCell>
                  <TableCell>Roles</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>{presetStatus === 'DELETED' ? 'Deletion Reason' : 'Last Login'}</TableCell>
                  <TableCell>Registered</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {items.length === 0 ? (
                  <TableRow><TableCell colSpan={7} align="center" sx={{ py: 4 }}>No accounts found.</TableCell></TableRow>
                ) : (
                  items.map((u) => (
                    <TableRow key={u.id} hover sx={{ cursor: 'pointer' }} onClick={() => setSelectedUserId(u.id)}>
                      <TableCell padding="checkbox" onClick={(e) => e.stopPropagation()}>
                        <Checkbox checked={selected.includes(u.id)} onChange={() => toggleOne(u.id)} />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600}>{u.fullName ?? 'Unnamed'}</Typography>
                        <Typography variant="caption" color="text.secondary">{u.id.slice(0, 8)}…</Typography>
                      </TableCell>
                      <TableCell>{u.maskedPhone}</TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5}>
                          {u.roles.map((r) => <StatusBadge key={r} status={r} />)}
                        </Stack>
                      </TableCell>
                      <TableCell><StatusBadge status={u.accountStatus} /></TableCell>
                      <TableCell>
                        {presetStatus === 'DELETED'
                          ? (u.deletionReason ?? '—')
                          : (u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Never')}
                      </TableCell>
                      <TableCell>{new Date(u.createdAt).toLocaleDateString()}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <TablePagination
              component="div"
              count={total}
              page={page}
              onPageChange={(_, p) => setPage(p)}
              rowsPerPage={pageSize}
              onRowsPerPageChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}
            />
          </>
        )}
      </Paper>

      <UserDetailDrawer
        userId={selectedUserId}
        permissions={permissions}
        onClose={() => setSelectedUserId(null)}
        onChanged={load}
      />

      <Dialog open={Boolean(bulkAction)} onClose={bulkBusy ? undefined : () => setBulkAction(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Confirm Bulk {bulkAction?.replace(/_/g, ' ')}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2">Applies to <strong>{selected.length}</strong> selected account(s) (GLOBAL scope).</Typography>
            <TextField label="Reason (Required)" size="small" multiline minRows={2} value={bulkReason} onChange={(e) => setBulkReason(e.target.value)} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBulkAction(null)} disabled={bulkBusy}>Cancel</Button>
          <Button variant="contained" color="error" disabled={bulkBusy || bulkReason.trim().length < 3} onClick={() => void runBulk()}>
            {bulkBusy ? 'Processing...' : 'Confirm'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
