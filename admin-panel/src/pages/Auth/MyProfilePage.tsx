import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useToast } from '../../components/common/ToastProvider';
import { adminApi } from '../../services/api';
import type { AdminUser } from '../../types';

export function MyProfilePage({ admin, onLogoutAll }: { admin: AdminUser; onLogoutAll: () => void }) {
  const { notify } = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const changePassword = async () => {
    setBusy(true);
    try {
      const res = await adminApi.changePassword(currentPassword, newPassword);
      notify(res.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Failed to change password', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h4">My Profile</Typography>
        <Typography variant="body2" color="text.secondary">Manage your administrator password and active sessions.</Typography>
      </Box>

      <Paper sx={{ p: 2.5 }}>
        <Stack spacing={1}>
          <Typography variant="h6">{admin.fullName}</Typography>
          <Typography variant="body2" color="text.secondary">{admin.email}</Typography>
          <Box><StatusBadge status={admin.role} /></Box>
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap pt={1}>
            {admin.permissions.map((p) => (
              <Chip key={p} size="small" label={p} sx={{ fontSize: '0.7rem', height: 22 }} />
            ))}
          </Stack>
        </Stack>
      </Paper>

      <Paper sx={{ p: 2.5, maxWidth: 480 }}>
        <Typography variant="h6" mb={2}>Change Password</Typography>
        <Stack spacing={2}>
          <TextField label="Current Password" type="password" size="small" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} fullWidth />
          <TextField label="New Password (min 10 chars)" type="password" size="small" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} fullWidth />
          <Button variant="contained" disabled={busy || newPassword.length < 10 || !currentPassword} onClick={() => void changePassword()}>
            {busy ? 'Updating...' : 'Update Password'}
          </Button>
        </Stack>
      </Paper>

      <Paper sx={{ p: 2.5, maxWidth: 480 }}>
        <Alert severity="warning" sx={{ mb: 2 }}>
          Logging out from all admin sessions revokes every browser session signed into your account.
        </Alert>
        <Button variant="outlined" color="error" onClick={onLogoutAll}>
          Logout From All Sessions
        </Button>
      </Paper>
    </Stack>
  );
}
