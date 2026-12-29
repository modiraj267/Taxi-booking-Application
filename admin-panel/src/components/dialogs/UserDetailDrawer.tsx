import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { X } from 'lucide-react';
import { adminApi } from '../../services/api';
import type { ActionScope, UserDetailResponse } from '../../types';
import { StatusBadge } from '../common/StatusBadge';
import { useToast } from '../common/ToastProvider';
import { AccountActionDialog, type AccountActionKind } from './AccountActionDialog';

export function UserDetailDrawer({
  userId,
  permissions,
  onClose,
  onChanged,
}: {
  userId: string | null;
  permissions: readonly string[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const { notify } = useToast();
  const [data, setData] = useState<UserDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState(0);
  const [action, setAction] = useState<{ kind: AccountActionKind; scope: ActionScope } | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [saving, setSaving] = useState(false);

  const can = (p: string) => permissions.includes(p);

  const load = () => {
    if (!userId) return;
    setLoading(true);
    adminApi
      .getUser(userId)
      .then((res) => {
        setData(res);
        setEditName(res.user.fullName ?? '');
        setEditEmail(res.user.email ?? '');
      })
      .catch((e) => notify(e instanceof Error ? e.message : 'Failed to load user details', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (userId) {
      setTab(0);
      load();
    } else {
      setData(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const handleSave = async () => {
    if (!userId) return;
    setSaving(true);
    try {
      const updated = await adminApi.updateUser(userId, {
        ...(editName.trim().length >= 2 ? { fullName: editName.trim() } : {}),
        email: editEmail.trim() || null,
      });
      setData(updated);
      notify('Profile updated.');
      onChanged();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Update failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await adminApi.revokeSession(sessionId, { type: 'MOBILE', reason: 'Revoked from User Details' });
      notify('Session revoked.');
      load();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Failed to revoke session.', 'error');
    }
  };

  const availableScopes: ActionScope[] = ['GLOBAL'];
  if (data?.customerProfile) availableScopes.push('CUSTOMER');
  if (data?.driverProfile) availableScopes.push('DRIVER');

  return (
    <Drawer anchor="right" open={Boolean(userId)} onClose={onClose} PaperProps={{ sx: { width: { xs: '100%', sm: 540 }, p: 0 } }}>
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Typography variant="h6">{data?.user.fullName ?? 'User Details'}</Typography>
          <Typography variant="caption" color="text.secondary">
            {data?.user.id ?? userId}
          </Typography>
        </Box>
        <IconButton onClick={onClose} aria-label="Close">
          <X size={18} />
        </IconButton>
      </Box>
      <Divider />

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
          <CircularProgress />
        </Box>
      ) : data ? (
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <Tabs value={tab} onChange={(_, v: number) => setTab(v)} variant="scrollable" scrollButtons="auto" sx={{ px: 2, borderBottom: 1, borderColor: 'divider' }}>
            <Tab label="Overview" />
            <Tab label="Profiles" />
            <Tab label={`Sessions (${data.sessions.filter((s) => s.isActive).length})`} />
            <Tab label="Auth Activity" />
            <Tab label="Audit History" />
          </Tabs>

          <Box sx={{ flex: 1, overflow: 'auto', p: 2.5 }}>
            {tab === 0 && (
              <Stack spacing={2}>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <StatusBadge status={data.user.accountStatus} />
                  {data.user.roles.map((r) => (
                    <StatusBadge key={r} status={r} />
                  ))}
                  {data.user.phoneVerifiedAt && <Chip size="small" label="Phone Verified" color="success" variant="outlined" sx={{ height: 22 }} />}
                </Stack>

                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
                  <Box><Typography variant="caption" color="text.secondary">Mobile</Typography><Typography variant="body2" fontWeight={600}>{data.user.maskedPhone}</Typography></Box>
                  <Box><Typography variant="caption" color="text.secondary">Last Login</Typography><Typography variant="body2">{data.user.lastLoginAt ? new Date(data.user.lastLoginAt).toLocaleString() : 'Never'}</Typography></Box>
                  <Box><Typography variant="caption" color="text.secondary">Registered</Typography><Typography variant="body2">{new Date(data.user.createdAt).toLocaleString()}</Typography></Box>
                  <Box><Typography variant="caption" color="text.secondary">Updated</Typography><Typography variant="body2">{new Date(data.user.updatedAt).toLocaleString()}</Typography></Box>
                </Box>

                {data.user.blockReason && <Alert severity="error">Blocked: {data.user.blockReason}</Alert>}
                {data.user.suspensionReason && <Alert severity="warning">Suspended: {data.user.suspensionReason} {data.user.suspendedUntil ? `(until ${new Date(data.user.suspendedUntil).toLocaleString()})` : ''}</Alert>}
                {data.user.deletionReason && <Alert severity="error">Deleted ({data.user.deletionScope ?? 'GLOBAL'}): {data.user.deletionReason}</Alert>}

                {can('users.update') && (
                  <Stack spacing={1.5} sx={{ pt: 1 }}>
                    <Typography variant="subtitle2">Edit Permitted Profile Fields</Typography>
                    <TextField label="Full Name" size="small" value={editName} onChange={(e) => setEditName(e.target.value)} fullWidth />
                    <TextField label="Email" size="small" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} fullWidth />
                    <Button variant="outlined" size="small" onClick={() => void handleSave()} disabled={saving}>
                      {saving ? 'Saving...' : 'Save Changes'}
                    </Button>
                  </Stack>
                )}

                <Divider />
                <Typography variant="subtitle2">Account Lifecycle Actions</Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  {can('users.block') && data.user.accountStatus !== 'BLOCKED' && data.user.accountStatus !== 'DELETED' && (
                    <Button size="small" variant="outlined" color="error" onClick={() => setAction({ kind: 'BLOCK', scope: 'GLOBAL' })}>Block</Button>
                  )}
                  {can('users.unblock') && data.user.accountStatus === 'BLOCKED' && (
                    <Button size="small" variant="outlined" color="success" onClick={() => setAction({ kind: 'UNBLOCK', scope: 'GLOBAL' })}>Unblock</Button>
                  )}
                  {can('users.suspend') && data.user.accountStatus !== 'DELETED' && (
                    <Button size="small" variant="outlined" color="warning" onClick={() => setAction({ kind: 'SUSPEND', scope: 'GLOBAL' })}>Suspend</Button>
                  )}
                  {can('users.unsuspend') && data.user.accountStatus === 'SUSPENDED' && (
                    <Button size="small" variant="outlined" color="success" onClick={() => setAction({ kind: 'UNSUSPEND', scope: 'GLOBAL' })}>Unsuspend</Button>
                  )}
                  {can('sessions.revoke') && (
                    <Button size="small" variant="outlined" onClick={() => setAction({ kind: 'REVOKE_SESSIONS', scope: 'GLOBAL' })}>Revoke Sessions</Button>
                  )}
                  {can('users.delete') && data.user.accountStatus !== 'DELETED' && (
                    <Button size="small" variant="contained" color="error" onClick={() => setAction({ kind: 'SOFT_DELETE', scope: 'GLOBAL' })}>Soft Delete</Button>
                  )}
                  {can('users.restore') && data.user.accountStatus === 'DELETED' && (
                    <Button size="small" variant="contained" color="success" onClick={() => setAction({ kind: 'RESTORE', scope: 'GLOBAL' })}>Restore</Button>
                  )}
                  {can('users.permanent_delete') && (
                    <Button size="small" variant="outlined" color="error" onClick={() => setAction({ kind: 'PERMANENT_DELETE', scope: 'GLOBAL' })}>Permanent Delete</Button>
                  )}
                </Stack>
              </Stack>
            )}

            {tab === 1 && (
              <Stack spacing={2}>
                <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                    <Typography variant="subtitle2">Customer Profile</Typography>
                    {data.customerProfile && <StatusBadge status={data.customerProfile.accountStatus} />}
                  </Stack>
                  {data.customerProfile ? (
                    <Stack spacing={0.5}>
                      <Typography variant="body2">Name: {data.customerProfile.fullName ?? '—'}</Typography>
                      <Typography variant="body2">Email: {data.customerProfile.email ?? '—'}</Typography>
                      <Typography variant="body2">Complete: {data.customerProfile.isProfileComplete ? 'Yes' : 'No'}</Typography>
                      {data.customerProfile.blockReason && <Typography variant="caption" color="error">Block: {data.customerProfile.blockReason}</Typography>}
                      {data.customerProfile.deletionReason && <Typography variant="caption" color="error">Deleted: {data.customerProfile.deletionReason}</Typography>}
                      <Stack direction="row" spacing={1} pt={1}>
                        {can('users.block') && data.customerProfile.accountStatus !== 'BLOCKED' && data.customerProfile.accountStatus !== 'DELETED' && (
                          <Button size="small" color="error" onClick={() => setAction({ kind: 'BLOCK', scope: 'CUSTOMER' })}>Block Customer</Button>
                        )}
                        {can('users.unblock') && data.customerProfile.accountStatus === 'BLOCKED' && (
                          <Button size="small" color="success" onClick={() => setAction({ kind: 'UNBLOCK', scope: 'CUSTOMER' })}>Unblock Customer</Button>
                        )}
                        {can('users.delete') && data.customerProfile.accountStatus !== 'DELETED' && (
                          <Button size="small" color="error" onClick={() => setAction({ kind: 'SOFT_DELETE', scope: 'CUSTOMER' })}>Delete Customer</Button>
                        )}
                        {can('users.restore') && data.customerProfile.accountStatus === 'DELETED' && (
                          <Button size="small" color="success" onClick={() => setAction({ kind: 'RESTORE', scope: 'CUSTOMER' })}>Restore Customer</Button>
                        )}
                      </Stack>
                    </Stack>
                  ) : (
                    <Typography variant="body2" color="text.secondary">Not enrolled in Customer App.</Typography>
                  )}
                </Box>

                <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                    <Typography variant="subtitle2">Driver Profile</Typography>
                    {data.driverProfile && <StatusBadge status={data.driverProfile.accountStatus} />}
                  </Stack>
                  {data.driverProfile ? (
                    <Stack spacing={0.5}>
                      <Typography variant="body2">Name: {data.driverProfile.fullName ?? '—'}</Typography>
                      <Typography variant="body2">City: {data.driverProfile.city ?? '—'}</Typography>
                      <Typography variant="body2">Verification: {data.driverProfile.verificationStatus}</Typography>
                      <Typography variant="body2">Operational: {data.driverProfile.isOperational ? 'Yes' : 'No (Pending KYC phase)'}</Typography>
                      {data.driverProfile.blockReason && <Typography variant="caption" color="error">Block: {data.driverProfile.blockReason}</Typography>}
                      {data.driverProfile.deletionReason && <Typography variant="caption" color="error">Deleted: {data.driverProfile.deletionReason}</Typography>}
                      <Stack direction="row" spacing={1} pt={1}>
                        {can('users.block') && data.driverProfile.accountStatus !== 'BLOCKED' && data.driverProfile.accountStatus !== 'DELETED' && (
                          <Button size="small" color="error" onClick={() => setAction({ kind: 'BLOCK', scope: 'DRIVER' })}>Block Driver</Button>
                        )}
                        {can('users.unblock') && data.driverProfile.accountStatus === 'BLOCKED' && (
                          <Button size="small" color="success" onClick={() => setAction({ kind: 'UNBLOCK', scope: 'DRIVER' })}>Unblock Driver</Button>
                        )}
                        {can('users.delete') && data.driverProfile.accountStatus !== 'DELETED' && (
                          <Button size="small" color="error" onClick={() => setAction({ kind: 'SOFT_DELETE', scope: 'DRIVER' })}>Delete Driver</Button>
                        )}
                        {can('users.restore') && data.driverProfile.accountStatus === 'DELETED' && (
                          <Button size="small" color="success" onClick={() => setAction({ kind: 'RESTORE', scope: 'DRIVER' })}>Restore Driver</Button>
                        )}
                      </Stack>
                    </Stack>
                  ) : (
                    <Typography variant="body2" color="text.secondary">Not enrolled in Driver App.</Typography>
                  )}
                </Box>
              </Stack>
            )}

            {tab === 2 && (
              <Stack spacing={1.5}>
                {data.sessions.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">No sessions recorded.</Typography>
                ) : (
                  data.sessions.map((s) => (
                    <Box key={s.id} sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Stack direction="row" spacing={1} alignItems="center">
                          <StatusBadge status={s.appType} />
                          <StatusBadge status={s.isActive ? 'ACTIVE' : 'REVOKED'} />
                        </Stack>
                        {s.isActive && can('sessions.revoke') && (
                          <Button size="small" color="error" onClick={() => void handleRevokeSession(s.id)}>Revoke</Button>
                        )}
                      </Stack>
                      <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
                        Created: {new Date(s.createdAt).toLocaleString()} · Expires: {new Date(s.expiresAt).toLocaleString()}
                      </Typography>
                      {s.revokeReason && <Typography variant="caption" color="error">Revoke reason: {s.revokeReason}</Typography>}
                    </Box>
                  ))
                )}
              </Stack>
            )}

            {tab === 3 && (
              <Stack spacing={1}>
                {data.authEvents.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">No authentication events yet.</Typography>
                ) : (
                  data.authEvents.map((e) => (
                    <Box key={e.id} sx={{ p: 1.25, border: 1, borderColor: 'divider', borderRadius: 1.5 }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography variant="caption" fontWeight={700}>{e.eventType}</Typography>
                        <StatusBadge status={e.outcome} />
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        {e.appType} · {new Date(e.createdAt).toLocaleString()} {e.reason ? `· ${e.reason}` : ''}
                      </Typography>
                    </Box>
                  ))
                )}
              </Stack>
            )}

            {tab === 4 && (
              <Stack spacing={1}>
                {data.auditLogs.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">No administrative history yet.</Typography>
                ) : (
                  data.auditLogs.map((a) => (
                    <Box key={a.id} sx={{ p: 1.25, border: 1, borderColor: 'divider', borderRadius: 1.5 }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography variant="caption" fontWeight={700}>{a.action}</Typography>
                        {a.scope && <StatusBadge status={a.scope} />}
                      </Stack>
                      <Typography variant="caption" color="text.secondary" display="block">
                        By {a.actorRole ?? 'SYSTEM'} ({a.actorId.slice(0, 8)}) · {new Date(a.createdAt).toLocaleString()}
                      </Typography>
                      {a.reason && <Typography variant="caption">Reason: {a.reason}</Typography>}
                    </Box>
                  ))
                )}
              </Stack>
            )}
          </Box>
        </Box>
      ) : null}

      {action && data && (
        <AccountActionDialog
          open={Boolean(action)}
          userId={data.user.id}
          userLabel={`${data.user.fullName ?? 'Unnamed'} (${data.user.maskedPhone})`}
          action={action.kind}
          defaultScope={action.scope}
          availableScopes={availableScopes}
          onClose={() => setAction(null)}
          onSuccess={(msg) => {
            notify(msg);
            load();
            onChanged();
          }}
        />
      )}
    </Drawer>
  );
}
