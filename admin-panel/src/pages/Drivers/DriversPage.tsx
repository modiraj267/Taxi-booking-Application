import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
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
import { StatusBadge } from '../../components/common/StatusBadge';
import { adminApi, AdminApiError } from '../../services/api';
import type { DriverDetail, DriverItem } from '../../types';

export function DriversPage() {
  const [items, setItems] = useState<DriverItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<DriverDetail | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await adminApi.listDrivers({ page: page + 1, pageSize, search: search.trim() || undefined, status });
      setItems(res.items);
      setTotal(res.total);
    } catch (e) {
      setError(e instanceof AdminApiError ? e.message : 'Failed to load drivers.');
    }
  }, [page, pageSize, search, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = async (id: string) => {
    try {
      setSelected(await adminApi.getDriver(id));
    } catch (e) {
      setError(e instanceof AdminApiError ? e.message : 'Failed to load driver detail.');
    }
  };

  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h4">Drivers</Typography>
        <Typography variant="body2" color="text.secondary">
          Registered Driver App applicant accounts. KYC verification will be added in a future phase.
        </Typography>
      </Box>

      {error && <Alert severity="error">{error}</Alert>}

      <Paper sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField
            size="small"
            placeholder="Search by name, email, or city..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            sx={{ flex: 1 }}
          />
          <TextField
            select
            size="small"
            label="Verification Status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(0);
            }}
            sx={{ minWidth: 220 }}
          >
            <MenuItem value="ALL">All statuses</MenuItem>
            <MenuItem value="PENDING_VERIFICATION">Pending Verification</MenuItem>
            <MenuItem value="VERIFIED">Verified</MenuItem>
            <MenuItem value="SUSPENDED">Suspended</MenuItem>
          </TextField>
        </Stack>
      </Paper>

      <Paper>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>City</TableCell>
              <TableCell>Phone</TableCell>
              <TableCell>Profile</TableCell>
              <TableCell>Verification</TableCell>
              <TableCell>Joined</TableCell>
              <TableCell align="right">Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                  No driver accounts found.
                </TableCell>
              </TableRow>
            ) : (
              items.map((d) => (
                <TableRow key={d.id} hover>
                  <TableCell sx={{ fontWeight: 600 }}>{d.fullName ?? 'Unnamed'}</TableCell>
                  <TableCell>{d.city ?? '—'}</TableCell>
                  <TableCell>{d.maskedPhone}</TableCell>
                  <TableCell>{d.isProfileComplete ? 'Complete' : 'Incomplete'}</TableCell>
                  <TableCell><StatusBadge value={d.verificationStatus} /></TableCell>
                  <TableCell>{new Date(d.createdAt).toLocaleDateString()}</TableCell>
                  <TableCell align="right">
                    <Button size="small" onClick={() => void openDetail(d.id)}>
                      View
                    </Button>
                  </TableCell>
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
          onRowsPerPageChange={(e) => {
            setPageSize(Number(e.target.value));
            setPage(0);
          }}
        />
      </Paper>

      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} fullWidth maxWidth="xs">
        <DialogTitle>Driver Details</DialogTitle>
        <DialogContent dividers>
          {selected && (
            <Stack spacing={1.25}>
              <Typography variant="body2"><strong>ID:</strong> {selected.id}</Typography>
              <Typography variant="body2"><strong>Name:</strong> {selected.fullName ?? 'Unnamed'}</Typography>
              <Typography variant="body2"><strong>Email:</strong> {selected.email ?? '—'}</Typography>
              <Typography variant="body2"><strong>City:</strong> {selected.city ?? '—'}</Typography>
              <Typography variant="body2"><strong>Phone:</strong> {selected.maskedPhone}</Typography>
              <Typography variant="body2"><strong>Roles:</strong> {selected.roles.join(', ')}</Typography>
              <Typography variant="body2"><strong>Verification:</strong> <StatusBadge value={selected.verificationStatus} /></Typography>
              <Typography variant="body2"><strong>Operational:</strong> {selected.isOperational ? 'Yes' : 'No (Pending future KYC phase)'}</Typography>
              <Typography variant="body2"><strong>Created:</strong> {new Date(selected.createdAt).toLocaleString()}</Typography>
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelected(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
