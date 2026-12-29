import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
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
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Plus, RefreshCw } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useToast } from '../../components/common/ToastProvider';
import { adminApi, AdminApiError } from '../../services/api';
import type { AdminRecord, AdminRole } from '../../types';

export function AdminUsersPage({ currentAdminId, permissions }: { currentAdminId: string; permissions: readonly string[] }) {
  const { notify } = useToast();
  const [items, setItems] = useState<AdminRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminRole>('ADMIN');
  const [adminPassword, setAdminPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const canCreate = permissions.includes('admins.create');
  const canDisable = permissions.includes('admins.disable');

  const load = useCallback(() => {
    setError(null);
    adminApi
      .listAdmins()
      .then((res) => setItems(res.items))
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load administrators'));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async () => {
    setBusy(true);
    try {
      if (adminPassword.trim()) await adminApi.reauthenticate(adminPassword);
      await adminApi.createAdmin({ email, fullName, password, role });
      notify('Administrator created.');
      setCreateOpen(false);
      setFullName('');
      setEmail('');
      setPassword('');
      setAdminPassword('');
      load();
    } catch (e) {
      if (e instanceof AdminApiError && e.code === 'REAUTH_REQUIRED') {
        notify('Enter your current admin password to confirm.', 'warning');
      } else {
        notify(e instanceof Error ? e.message : 'Failed to create admin', 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (a: AdminRecord) => {
    try {
      const res = a.isActive ? await adminApi.disableAdmin(a.id) : await adminApi.enableAdmin(a.id);
      notify(res.message);
      load();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Action failed (reauthentication may be required).', 'error');
    }
  };

  return (
    <Stack spacing={2.5}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Box>
          <Typography variant="h4">Admin Users</Typography>
          <Typography variant="body2" color="text.secondary">Manage console administrators and access levels.</Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          {canCreate && <Button size="small" variant="contained" startIcon={<Plus size={15} />} onClick={() => setCreateOpen(true)}>Add Admin</Button>}
          <Button size="small" variant="outlined" startIcon={<RefreshCw size={15} />} onClick={load}>Refresh</Button>
        </Stack>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}

      <Paper sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Email</TableCell>
              <TableCell>Role</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Last Login</TableCell>
              <TableCell align="right">Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((a) => (
              <TableRow key={a.id}>
                <TableCell><Typography variant="body2" fontWeight={600}>{a.fullName}</Typography></TableCell>
                <TableCell>{a.email}</TableCell>
                <TableCell><StatusBadge status={a.role} /></TableCell>
                <TableCell><StatusBadge status={a.isActive ? 'ACTIVE' : 'BLOCKED'} /></TableCell>
                <TableCell>{a.lastLoginAt ? new Date(a.lastLoginAt).toLocaleString() : 'Never'}</TableCell>
                <TableCell align="right">
                  {canDisable && a.id !== currentAdminId ? (
                    <Button size="small" color={a.isActive ? 'error' : 'success'} onClick={() => void toggleActive(a)}>
                      {a.isActive ? 'Disable' : 'Enable'}
                    </Button>
                  ) : '—'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Create Administrator</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Full Name" size="small" value={fullName} onChange={(e) => setFullName(e.target.value)} fullWidth />
            <TextField label="Email" size="small" type="email" value={email} onChange={(e) => setEmail(e.target.value)} fullWidth />
            <TextField label="Temporary Password (min 10 chars)" size="small" type="password" value={password} onChange={(e) => setPassword(e.target.value)} fullWidth />
            <FormControl size="small" fullWidth>
              <InputLabel>Role</InputLabel>
              <Select label="Role" value={role} onChange={(e) => setRole(e.target.value as AdminRole)}>
                <MenuItem value="ADMIN">ADMIN</MenuItem>
                <MenuItem value="SUPPORT_ADMIN">SUPPORT_ADMIN</MenuItem>
                <MenuItem value="ANALYST">ANALYST</MenuItem>
                <MenuItem value="VIEWER">VIEWER</MenuItem>
                <MenuItem value="SUPER_ADMIN">SUPER_ADMIN</MenuItem>
              </Select>
            </FormControl>
            <TextField label="Your Password (Reauth)" size="small" type="password" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={busy || password.length < 10} onClick={() => void handleCreate()}>
            {busy ? 'Creating...' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
