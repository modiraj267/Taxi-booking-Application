import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useToast } from '../../components/common/ToastProvider';
import { adminApi } from '../../services/api';
import type { SettingsData } from '../../types';

export function SettingsPage({ permissions }: { permissions: readonly string[] }) {
  const { notify } = useToast();
  const [data, setData] = useState<SettingsData | null>(null);
  const [form, setForm] = useState<SettingsData['editable'] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canEdit = permissions.includes('settings.update');

  useEffect(() => {
    adminApi
      .getSettings()
      .then((res) => {
        setData(res);
        setForm(res.editable);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load settings'));
  }, []);

  const save = async () => {
    if (!form) return;
    setSaving(true);
    try {
      const updated = await adminApi.updateSettings({
        appDisplayName: form.appDisplayName,
        supportEmail: form.supportEmail,
        supportPhone: form.supportPhone,
        timezone: form.timezone,
        dateFormat: form.dateFormat,
        retentionDays: Number(form.retentionDays),
      });
      setData(updated);
      setForm(updated.editable);
      notify('Settings saved.');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h4">System Settings</Typography>
        <Typography variant="body2" color="text.secondary">
          Controlled platform configuration. Security environment secrets and OTP delivery modes are read-only here.
        </Typography>
      </Box>

      {error && <Alert severity="error">{error}</Alert>}

      {form && data && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.2fr 1fr' }, gap: 2 }}>
          <Paper sx={{ p: 2.5 }}>
            <Typography variant="h6" mb={2}>Editable Platform Settings</Typography>
            <Stack spacing={2}>
              <TextField label="App Display Name" size="small" disabled={!canEdit} value={form.appDisplayName} onChange={(e) => setForm({ ...form, appDisplayName: e.target.value })} fullWidth />
              <TextField label="Support Email" size="small" disabled={!canEdit} value={form.supportEmail} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} fullWidth />
              <TextField label="Support Phone" size="small" disabled={!canEdit} value={form.supportPhone} onChange={(e) => setForm({ ...form, supportPhone: e.target.value })} fullWidth />
              <TextField label="Timezone" size="small" disabled={!canEdit} value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} fullWidth />
              <TextField label="Date Format" size="small" disabled={!canEdit} value={form.dateFormat} onChange={(e) => setForm({ ...form, dateFormat: e.target.value })} fullWidth />
              <TextField label="Account Retention Policy (Days)" type="number" size="small" disabled={!canEdit} value={form.retentionDays} onChange={(e) => setForm({ ...form, retentionDays: Number(e.target.value) })} fullWidth />
              {canEdit && (
                <Button variant="contained" onClick={() => void save()} disabled={saving}>
                  {saving ? 'Saving...' : 'Save Settings'}
                </Button>
              )}
            </Stack>
          </Paper>

          <Paper sx={{ p: 2.5 }}>
            <Typography variant="h6" mb={2}>Security & Session Policies (Read-Only)</Typography>
            <Stack spacing={1.25}>
              <Typography variant="body2">Access Token TTL: <strong>{data.policiesReadOnly.accessTokenTtlSeconds}s</strong></Typography>
              <Typography variant="body2">Refresh Token TTL: <strong>{data.policiesReadOnly.refreshTokenTtlSeconds}s</strong></Typography>
              <Typography variant="body2">OTP Expiry: <strong>{data.policiesReadOnly.otpExpirySeconds}s</strong></Typography>
              <Typography variant="body2">OTP Resend Cooldown: <strong>{data.policiesReadOnly.otpResendSeconds}s</strong></Typography>
              <Typography variant="body2">OTP Max Attempts: <strong>{data.policiesReadOnly.otpMaxAttempts}</strong></Typography>
              <Typography variant="body2">OTP Delivery Mode: <strong>{data.policiesReadOnly.otpDeliveryMode}</strong></Typography>
              <Alert severity={data.policiesReadOnly.consoleOtpEnabledInEnv ? 'warning' : 'info'} sx={{ mt: 1 }}>
                {data.policiesReadOnly.consoleOtpEnabledInEnv
                  ? 'Local dev console OTP logging is active (automatically blocked in production).'
                  : 'Console OTP logging is disabled.'}
              </Alert>
            </Stack>
          </Paper>
        </Box>
      )}
    </Stack>
  );
}
