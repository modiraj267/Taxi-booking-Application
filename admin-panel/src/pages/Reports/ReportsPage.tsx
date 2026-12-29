import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { Download } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { adminApi } from '../../services/api';

export function ReportsPage({ mode, permissions }: { mode: 'registrations' | 'status'; permissions: readonly string[] }) {
  const [groupBy, setGroupBy] = useState<'day' | 'week' | 'month'>('day');
  const [regData, setRegData] = useState<{
    series: Array<{ period: string; uniqueUsers: number; customers: number; drivers: number }>;
    totals: { uniqueUsers: number; customers: number; drivers: number };
  } | null>(null);
  const [statusData, setStatusData] = useState<{
    global: Record<string, number>;
    customers: Record<string, number>;
    drivers: Record<string, number>;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canExport = permissions.includes('reports.export');

  const load = useCallback(() => {
    setError(null);
    if (mode === 'registrations') {
      adminApi
        .registrationReport({ groupBy })
        .then(setRegData)
        .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load report'));
    } else {
      adminApi
        .accountStatusReport()
        .then(setStatusData)
        .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load status report'));
    }
  }, [mode, groupBy]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Stack spacing={2.5}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
        <Box>
          <Typography variant="h4">{mode === 'registrations' ? 'Registration Reports' : 'Account Status Reports'}</Typography>
          <Typography variant="body2" color="text.secondary">
            Real MongoDB aggregations. CSV exports are formula-safe and audit logged.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          {mode === 'registrations' && (
            <FormControl size="small">
              <Select value={groupBy} onChange={(e) => setGroupBy(e.target.value as 'day' | 'week' | 'month')}>
                <MenuItem value="day">Daily</MenuItem>
                <MenuItem value="week">Weekly</MenuItem>
                <MenuItem value="month">Monthly</MenuItem>
              </Select>
            </FormControl>
          )}
          {canExport && (
            <Button variant="outlined" size="small" startIcon={<Download size={15} />} component="a" href={adminApi.exportUsersCsvUrl({})} target="_blank" rel="noreferrer">
              Export CSV
            </Button>
          )}
        </Stack>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}

      {mode === 'registrations' && regData && (
        <>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2 }}>
            <Paper sx={{ p: 2 }}><Typography variant="caption" color="text.secondary">Unique Users</Typography><Typography variant="h4">{regData.totals.uniqueUsers}</Typography></Paper>
            <Paper sx={{ p: 2 }}><Typography variant="caption" color="text.secondary">Customers</Typography><Typography variant="h4">{regData.totals.customers}</Typography></Paper>
            <Paper sx={{ p: 2 }}><Typography variant="caption" color="text.secondary">Drivers</Typography><Typography variant="h4">{regData.totals.drivers}</Typography></Paper>
          </Box>
          <Paper sx={{ p: 2.5 }}>
            <Box sx={{ height: 320 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={regData.series}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                  <XAxis dataKey="period" fontSize={12} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="uniqueUsers" name="Unique Users" fill="#B45309" />
                  <Bar dataKey="customers" name="Customers" fill="#1D4ED8" />
                  <Bar dataKey="drivers" name="Drivers" fill="#16A34A" />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </Paper>
        </>
      )}

      {mode === 'status' && statusData && (
        <Paper sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Scope</TableCell>
                <TableCell align="right">Active</TableCell>
                <TableCell align="right">Blocked</TableCell>
                <TableCell align="right">Suspended</TableCell>
                <TableCell align="right">Deleted</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {[
                { label: 'Global Identities', row: statusData.global },
                { label: 'Customer Profiles', row: statusData.customers },
                { label: 'Driver Profiles', row: statusData.drivers },
              ].map((entry) => (
                <TableRow key={entry.label}>
                  <TableCell><Typography variant="body2" fontWeight={600}>{entry.label}</Typography></TableCell>
                  <TableCell align="right">{entry.row.ACTIVE ?? 0}</TableCell>
                  <TableCell align="right">{entry.row.BLOCKED ?? 0}</TableCell>
                  <TableCell align="right">{entry.row.SUSPENDED ?? 0}</TableCell>
                  <TableCell align="right">{entry.row.DELETED ?? 0}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}
    </Stack>
  );
}
