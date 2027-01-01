import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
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
import { UserDetailDrawer } from '../../components/dialogs/UserDetailDrawer';
import { adminApi } from '../../services/api';
import type { DriverItem } from '../../types';

export function DriversPage({ permissions = [] }: { permissions?: readonly string[] }) {
  const [items, setItems] = useState<DriverItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const canReview = permissions.includes('drivers.manage');
  const [review, setReview] = useState<{ driver: DriverItem; decision: 'APPROVE' | 'REJECT' } | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(() => {
    setError(null);
    adminApi
      .listDrivers({ page: page + 1, pageSize, search, status })
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load drivers'));
  }, [page, pageSize, search, status]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  async function confirmReview() {
    if (!review || saving) return;
    const { driver, decision } = review;
    setSaving(true);
    setNotice('');
    try {
      await adminApi.reviewDriver(driver.id, decision, driver.verificationStatus);
      setNotice(`${driver.fullName || driver.id} was ${decision === 'APPROVE' ? 'approved' : 'rejected'}.`);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the driver review.');
    } finally {
      setReview(null);
      setSaving(false);
    }
  }

  return (
    <Stack spacing={2.5}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Box>
          <Typography variant="h4">Drivers</Typography>
          <Typography variant="body2" color="text.secondary">
            {total} driver profile(s). Only approved drivers can go online and accept rides.
          </Typography>
        </Box>
        <Button size="small" variant="outlined" startIcon={<RefreshCw size={15} />} onClick={load}>Refresh</Button>
      </Stack>

      <Paper sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
          <TextField size="small" placeholder="Search driver name, city, email, or ID" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} sx={{ flex: 1 }} />
          <FormControl size="small" sx={{ minWidth: 180 }}>
            <InputLabel>Status</InputLabel>
            <Select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
              <MenuItem value="ALL">Active / Restricted</MenuItem>
              <MenuItem value="ACTIVE">Active</MenuItem>
              <MenuItem value="BLOCKED">Blocked</MenuItem>
              <MenuItem value="SUSPENDED">Suspended</MenuItem>
              <MenuItem value="DELETED">Deleted</MenuItem>
              <MenuItem value="PENDING_VERIFICATION">Pending Verification</MenuItem>
              <MenuItem value="VERIFIED">Verified</MenuItem>
              <MenuItem value="REJECTED">Rejected</MenuItem>
            </Select>
          </FormControl>
        </Stack>
      </Paper>

      {error && <Alert severity="error">{error}</Alert>}
      {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}

      <Paper sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Mobile</TableCell>
              <TableCell>City</TableCell>
              <TableCell>Account Status</TableCell>
              <TableCell>Verification</TableCell>
              <TableCell>Joined</TableCell>
              {canReview && <TableCell>Review</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {items.length === 0 ? (
              <TableRow><TableCell colSpan={canReview ? 7 : 6} align="center" sx={{ py: 4 }}>No drivers found.</TableCell></TableRow>
            ) : (
              items.map((d) => (
                <TableRow key={d.id} hover sx={{ cursor: 'pointer' }} onClick={() => setSelectedId(d.id)}>
                  <TableCell><Typography variant="body2" fontWeight={600}>{d.fullName ?? 'Unnamed'}</Typography></TableCell>
                  <TableCell>{d.maskedPhone}</TableCell>
                  <TableCell>{d.city ?? '—'}</TableCell>
                  <TableCell><StatusBadge status={d.accountStatus} /></TableCell>
                  <TableCell><StatusBadge status={d.verificationStatus} /></TableCell>
                  <TableCell>{new Date(d.createdAt).toLocaleDateString()}</TableCell>
                  {canReview && (
                    <TableCell onClick={e => e.stopPropagation()}>
                      {d.accountStatus === 'ACTIVE' && !d.deletedAt && !d.isVerified &&
                        ['PENDING_VERIFICATION', 'REJECTED'].includes(d.verificationStatus) &&
                        (d.isProfileComplete ? (
                          <Stack direction="row" spacing={1}>
                            <Button size="small" variant="outlined" onClick={() => setReview({ driver: d, decision: 'APPROVE' })}>Approve</Button>
                            {d.verificationStatus === 'PENDING_VERIFICATION' && (
                              <Button size="small" color="error" onClick={() => setReview({ driver: d, decision: 'REJECT' })}>Reject</Button>
                            )}
                          </Stack>
                        ) : 'Incomplete profile')}
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <TablePagination component="div" count={total} page={page} onPageChange={(_, p) => setPage(p)} rowsPerPage={pageSize} onRowsPerPageChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }} />
      </Paper>

      <Dialog open={!!review} onClose={() => !saving && setReview(null)} maxWidth="xs" fullWidth>
        <DialogTitle>{review?.decision === 'APPROVE' ? 'Approve driver?' : 'Reject driver?'}</DialogTitle>
        <DialogContent>
          <Typography fontWeight={600}>{review?.driver.fullName || review?.driver.email}</Typography>
          <Typography variant="body2" color="text.secondary">{review?.driver.id}</Typography>
          <Typography sx={{ mt: 2 }}>
            {review?.decision === 'APPROVE'
              ? 'This driver will be able to go online and accept rides.'
              : 'This driver will remain offline. You can approve the profile later.'}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button disabled={saving} onClick={() => setReview(null)}>Cancel</Button>
          <Button disabled={saving} variant="contained" color={review?.decision === 'APPROVE' ? 'primary' : 'error'} onClick={confirmReview}>
            {saving ? 'Saving…' : review?.decision === 'APPROVE' ? 'Approve' : 'Reject'}
          </Button>
        </DialogActions>
      </Dialog>
      <UserDetailDrawer userId={selectedId} permissions={permissions} onClose={() => setSelectedId(null)} onChanged={load} />
    </Stack>
  );
}
