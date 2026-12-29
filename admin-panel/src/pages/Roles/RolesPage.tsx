import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { adminApi } from '../../services/api';
import type { RoleRecord } from '../../types';

export function RolesPage() {
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .listRoles()
      .then((res) => setRoles(res.items))
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load roles'));
  }, []);

  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h4">Roles & Permissions</Typography>
        <Typography variant="body2" color="text.secondary">
          Deny-by-default RBAC matrix enforced on every backend admin endpoint.
        </Typography>
      </Box>

      {error && <Alert severity="error">{error}</Alert>}

      <Stack spacing={2}>
        {roles.map((r) => (
          <Paper key={r.key} sx={{ p: 2.5 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
              <Box>
                <Typography variant="h6">{r.name} ({r.key})</Typography>
                <Typography variant="body2" color="text.secondary">{r.description}</Typography>
              </Box>
              {r.isSystem && <Chip size="small" label="System Role" variant="outlined" />}
            </Stack>
            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap mt={1.5}>
              {r.permissions.map((p) => (
                <Chip key={p} size="small" label={p} sx={{ fontSize: '0.72rem', height: 22 }} />
              ))}
            </Stack>
          </Paper>
        ))}
      </Stack>
    </Stack>
  );
}
