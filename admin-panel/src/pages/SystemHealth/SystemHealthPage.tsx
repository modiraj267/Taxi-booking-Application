import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { RefreshCw } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { adminApi } from '../../services/api';
import type { SystemHealthData } from '../../types';

export function SystemHealthPage() {
  const [data, setData] = useState<SystemHealthData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    adminApi
      .systemHealth()
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load system health'));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Stack spacing={2.5}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Box>
          <Typography variant="h4">System Health</Typography>
          <Typography variant="body2" color="text.secondary">
            Live connectivity and runtime health (credentials and secrets are never exposed).
          </Typography>
        </Box>
        <Button size="small" variant="outlined" startIcon={<RefreshCw size={15} />} onClick={load}>Refresh</Button>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}

      {data && (
        <>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 2 }}>
            <Paper sx={{ p: 2.5 }}>
              <Typography variant="caption" color="text.secondary">Overall Status</Typography>
              <Box mt={1}><StatusBadge status={data.status} /></Box>
              <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                API v{data.apiVersion} · {data.environment}
              </Typography>
            </Paper>
            <Paper sx={{ p: 2.5 }}>
              <Typography variant="caption" color="text.secondary">MongoDB Atlas</Typography>
              <Box mt={1}><StatusBadge status={data.services.mongodb.status} /></Box>
              <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                Latency: {data.services.mongodb.latencyMs ?? '—'} ms
              </Typography>
            </Paper>
            <Paper sx={{ p: 2.5 }}>
              <Typography variant="caption" color="text.secondary">Redis Store</Typography>
              <Box mt={1}><StatusBadge status={data.services.redis.status} /></Box>
              <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                Latency: {data.services.redis.latencyMs ?? '—'} ms
              </Typography>
            </Paper>
            <Paper sx={{ p: 2.5 }}>
              <Typography variant="caption" color="text.secondary">OTP / SMS Mode</Typography>
              <Box mt={1}><StatusBadge status={data.smsProviderStatus} /></Box>
              <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                Delivery mode: {data.otpDeliveryMode}
              </Typography>
            </Paper>
          </Box>

          <Paper sx={{ p: 2.5 }}>
            <Typography variant="h6" mb={1.5}>Runtime Metrics</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 2 }}>
              <Box><Typography variant="caption" color="text.secondary">Uptime</Typography><Typography variant="body1" fontWeight={600}>{Math.floor(data.uptimeSeconds / 60)} min ({data.uptimeSeconds}s)</Typography></Box>
              <Box><Typography variant="caption" color="text.secondary">Memory RSS</Typography><Typography variant="body1" fontWeight={600}>{data.memory.rssMb} MB</Typography></Box>
              <Box><Typography variant="caption" color="text.secondary">Heap Used / Total</Typography><Typography variant="body1" fontWeight={600}>{data.memory.heapUsedMb} / {data.memory.heapTotalMb} MB</Typography></Box>
              <Box><Typography variant="caption" color="text.secondary">Checked At</Typography><Typography variant="body1" fontWeight={600}>{new Date(data.checkedAt).toLocaleString()}</Typography></Box>
            </Box>
          </Paper>
        </>
      )}
    </Stack>
  );
}
