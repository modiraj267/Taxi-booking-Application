import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { adminApi, AdminApiError } from '../../services/api';
import type { ActionScope, PermanentDeletePreview } from '../../types';

export type AccountActionKind =
  | 'BLOCK'
  | 'UNBLOCK'
  | 'SUSPEND'
  | 'UNSUSPEND'
  | 'SOFT_DELETE'
  | 'RESTORE'
  | 'REVOKE_SESSIONS'
  | 'PERMANENT_DELETE';

const LABELS: Record<AccountActionKind, string> = {
  BLOCK: 'Block Account',
  UNBLOCK: 'Unblock Account',
  SUSPEND: 'Suspend Account',
  UNSUSPEND: 'Unsuspend Account',
  SOFT_DELETE: 'Soft Delete Account',
  RESTORE: 'Restore Account',
  REVOKE_SESSIONS: 'Revoke Active Sessions',
  PERMANENT_DELETE: 'Permanent Delete (Irreversible)',
};

export function AccountActionDialog({
  open,
  userId,
  userLabel,
  action,
  defaultScope = 'GLOBAL',
  availableScopes = ['GLOBAL', 'CUSTOMER', 'DRIVER'],
  onClose,
  onSuccess,
}: {
  open: boolean;
  userId: string;
  userLabel: string;
  action: AccountActionKind;
  defaultScope?: ActionScope;
  availableScopes?: ActionScope[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [scope, setScope] = useState<ActionScope>(defaultScope);
  const [reason, setReason] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [suspendedUntil, setSuspendedUntil] = useState(() => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [confirmationText, setConfirmationText] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [preview, setPreview] = useState<PermanentDeletePreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setScope(defaultScope);
    setReason('');
    setInternalNote('');
    setConfirmationText('');
    setAdminPassword('');
    setError(null);
    setPreview(null);
  }, [open, defaultScope, action]);

  useEffect(() => {
    if (!open || action !== 'PERMANENT_DELETE') return;
    adminApi
      .previewPermanentDelete(userId, scope)
      .then(setPreview)
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not inspect dependencies'));
  }, [open, action, userId, scope]);

  const submit = async () => {
    setError(null);
    if (reason.trim().length < (action === 'PERMANENT_DELETE' ? 5 : 3)) {
      setError(`Provide a clear reason (min ${action === 'PERMANENT_DELETE' ? 5 : 3} chars).`);
      return;
    }
    setBusy(true);
    try {
      if (action === 'PERMANENT_DELETE') {
        if (adminPassword.trim()) {
          await adminApi.reauthenticate(adminPassword);
        }
        const res = await adminApi.permanentDeleteUser(userId, {
          scope,
          reason: reason.trim(),
          confirmationText: confirmationText.trim(),
        });
        onSuccess(res.message);
      } else if (action === 'BLOCK') {
        const res = await adminApi.blockUser(userId, {
          scope,
          reason: reason.trim(),
          ...(internalNote.trim() ? { internalNote: internalNote.trim() } : {}),
        });
        onSuccess(res.message);
      } else if (action === 'UNBLOCK') {
        const res = await adminApi.unblockUser(userId, { scope, reason: reason.trim() });
        onSuccess(res.message);
      } else if (action === 'SUSPEND') {
        const iso = new Date(suspendedUntil).toISOString();
        const res = await adminApi.suspendUser(userId, {
          scope,
          reason: reason.trim(),
          suspendedUntil: iso,
          ...(internalNote.trim() ? { internalNote: internalNote.trim() } : {}),
        });
        onSuccess(res.message);
      } else if (action === 'UNSUSPEND') {
        const res = await adminApi.unsuspendUser(userId, { scope, reason: reason.trim() });
        onSuccess(res.message);
      } else if (action === 'SOFT_DELETE') {
        const res = await adminApi.softDeleteUser(userId, { scope, reason: reason.trim() });
        onSuccess(res.message);
      } else if (action === 'RESTORE') {
        const res = await adminApi.restoreUser(userId, { scope, reason: reason.trim() });
        onSuccess(res.message);
      } else if (action === 'REVOKE_SESSIONS') {
        const res = await adminApi.revokeUserSessions(userId, { scope, reason: reason.trim() });
        onSuccess(res.message);
      }
      onClose();
    } catch (e) {
      if (e instanceof AdminApiError && e.code === 'REAUTH_REQUIRED') {
        setError('Please enter your current admin password to reauthenticate for this action.');
      } else {
        setError(e instanceof Error ? e.message : 'Action failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const isDestructive = action === 'BLOCK' || action === 'SOFT_DELETE' || action === 'PERMANENT_DELETE';

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{LABELS[action]}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Target: <strong>{userLabel}</strong> ({userId})
          </Typography>

          {action === 'SOFT_DELETE' && (
            <Alert severity="warning">
              Soft deletion revokes affected sessions and blocks login/OTP reactivation. Data is preserved in Deleted Accounts for recovery.
            </Alert>
          )}
          {action === 'PERMANENT_DELETE' && (
            <Alert severity="error">
              This action is <strong>irreversible</strong>. Only proceed after verifying the impact below.
            </Alert>
          )}

          <FormControl fullWidth size="small">
            <InputLabel>Action Scope</InputLabel>
            <Select label="Action Scope" value={scope} onChange={(e) => setScope(e.target.value as ActionScope)}>
              {availableScopes.map((s) => (
                <MenuItem key={s} value={s}>
                  {s === 'GLOBAL' ? 'GLOBAL (Both Apps / Shared Identity)' : `${s} Profile Only`}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {action === 'PERMANENT_DELETE' && preview && (
            <Alert severity="info" sx={{ fontSize: '0.8rem' }}>
              Profiles — Customer: <strong>{preview.hasCustomerProfile ? 'Yes' : 'No'}</strong>, Driver:{' '}
              <strong>{preview.hasDriverProfile ? 'Yes' : 'No'}</strong> | Sessions: {preview.relatedSessions} | Auth Events:{' '}
              {preview.relatedAuthEvents} | Deletes shared identity:{' '}
              <strong>{preview.willDeleteSharedIdentity ? 'YES' : 'NO (other profile preserved)'}</strong>
            </Alert>
          )}

          {action === 'SUSPEND' && (
            <TextField
              label="Suspend Until"
              type="datetime-local"
              size="small"
              value={suspendedUntil}
              onChange={(e) => setSuspendedUntil(e.target.value)}
              InputLabelProps={{ shrink: true }}
              fullWidth
            />
          )}

          <TextField
            label="Reason (Required)"
            size="small"
            multiline
            minRows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            fullWidth
          />

          {(action === 'BLOCK' || action === 'SUSPEND') && (
            <TextField
              label="Internal Admin Note (Optional)"
              size="small"
              value={internalNote}
              onChange={(e) => setInternalNote(e.target.value)}
              fullWidth
            />
          )}

          {action === 'PERMANENT_DELETE' && (
            <>
              <TextField
                label={`Type "${preview?.expectedConfirmationText ?? `DELETE ${userId.slice(0, 8).toUpperCase()}`}" to confirm`}
                size="small"
                autoComplete="off"
                name="confirm-delete-phrase"
                value={confirmationText}
                onChange={(e) => setConfirmationText(e.target.value)}
                fullWidth
              />
              <TextField
                label="Admin Password (Reauthentication)"
                type="password"
                size="small"
                autoComplete="new-password"
                name="admin-reauth-password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                fullWidth
              />
            </>
          )}

          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button variant="contained" color={isDestructive ? 'error' : 'primary'} onClick={() => void submit()} disabled={busy}>
          {busy ? 'Processing...' : 'Confirm'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
