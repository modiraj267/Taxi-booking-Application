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
import type { CustomerDetail, CustomerItem } from '../../types';

export function CustomersPage() {
  const [items, setItems] = useState<CustomerItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<CustomerDetail | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await adminApi.listCustomers({ page: page + 1, pageSize, search: search.trim() || undefined, status });
      setItems(res.items);
      setTotal(res.total);
    } catch (e) {
      setError(e instanceof AdminApiError ? e.message : 'Failed to load customers.');
    }
  }, [page, pageSize, search, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = async (id: string) => {
    try {
      setSelected(await adminApi.getCustomer(id));
    } catch (e) {
      setError(e instanceof AdminApiError ? e.message : 'Failed to load customer detail.');
    }
  };

  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h4">Customers</Typography>
        <Typography variant="body2" color="text.secondary">
          Registered Customer App profiles stored in MongoDB.
        </Typography>
      </Box>

      {error && <Alert severity="error">{error}</Alert>}

      <Paper sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField
            size="small"
            placeholder="Search by name or email..."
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
            label="Account Status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(0);
            }}
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="ALL">All statuses</MenuItem>
            <MenuItem value="ACTIVE">Active</MenuItem>
            <MenuItem value="SUSPENDED">Suspended</MenuItem>
            <MenuItem value="BLOCKED">Blocked</MenuItem>
          </TextField>
        </Stack>
      </Paper>

      <Paper>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Email</TableCell>
              <TableCell>Phone</TableCell>
              <TableCell>Profile</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Joined</TableCell>
              <TableCell align="right">Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                  No customer accounts found.
                </TableCell>
              </TableRow>
            ) : (
              items.map((c) => (
                <TableRow key={c.id} hover>
                  <TableCell sx={{ fontWeight: 600 }}>{c.fullName ?? 'Unnamed'}</TableCell>
                  <TableCell>{c.email ?? '—'}</TableCell>
                  <TableCell>{c.maskedPhone}</TableCell>
                  <TableCell>{c.isProfileComplete ? 'Complete' : 'Incomplete'}</TableCell>
                  <TableCell><StatusBadge value={c.accountStatus} /></TableCell>
                  <TableCell>{new Date(c.createdAt).toLocaleDateString()}</TableCell>
                  <TableCell align="right">
                    <Button size="small" onClick={() => void openDetail(c.id)}>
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
        <DialogTitle>Customer Details</DialogTitle>
        <DialogContent dividers>
          {selected && (
            <Stack spacing={1.25}>
              <Typography variant="body2"><strong>ID:</strong> {selected.id}</Typography>
              <Typography variant="body2"><strong>Name:</strong> {selected.fullName ?? 'Unnamed'}</Typography>
              <Typography variant="body2"><strong>Email:</strong> {selected.email ?? '—'}</Typography>
              <Typography variant="body2"><strong>Phone:</strong> {selected.maskedPhone}</Typography>
              <Typography variant="body2"><strong>Roles:</strong> {selected.roles.join(', ')}</Typography>
              <Typography variant="body2"><strong>Status:</strong> <StatusBadge value={selected.accountStatus} /></Typography>
              <Typography variant="body2"><strong>Profile Complete:</strong> {selected.isProfileComplete ? 'Yes' : 'No'}</Typography>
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
