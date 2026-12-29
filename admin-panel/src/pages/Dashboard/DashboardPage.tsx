import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import FormControl from '@mui/material/FormControl';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusBadge } from '../../components/common/StatusBadge';
import { adminApi } from '../../services/api';
import type { DashboardData } from '../../types';

const PIE_COLORS = ['#16A34A', '#DC2626', '#D97706', '#6B7280'];

function KpiCard({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <Paper sx={{ p: 2 }}>
      <Typography variant="caption" color="text.secondary" fontWeight={600}>
        {label}
      </Typography>
      <Typography variant="h4" sx={{ mt: 0.5, color: color ?? 'text.primary' }}>
        {value.toLocaleString()}
      </Typography>
    </Paper>
  );
}

export function DashboardPage() {
  const [days, setDays] = useState(14);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    adminApi
      .dashboard({ days })
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) {
    return (
      <Stack spacing={2}>
        <Skeleton variant="rounded" height={40} width={280} />
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 2 }}>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} variant="rounded" height={96} />
          ))}
        </Box>
        <Skeleton variant="rounded" height={280} />
      </Stack>
    );
  }

  if (error) {
    return (
      <Alert severity="error" action={<Button onClick={load}>Retry</Button>}>
        {error}
      </Alert>
    );
  }

  if (!data) return null;
  const m = data.metrics;
  const roleDist = [
    { name: 'Customers', value: m.totalCustomers },
    { name: 'Drivers', value: m.totalDrivers },
  ];

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={1.5}>
        <Box>
          <Typography variant="h4">Dashboard Overview</Typography>
          <Typography variant="body2" color="text.secondary">
            Live metrics from MongoDB (shared identities counted once in Total Unique Users).
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center">
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <Select value={days} onChange={(e) => setDays(Number(e.target.value))}>
              <MenuItem value={1}>Today</MenuItem>
              <MenuItem value={7}>Last 7 days</MenuItem>
              <MenuItem value={14}>Last 14 days</MenuItem>
              <MenuItem value={30}>Last 30 days</MenuItem>
              <MenuItem value={90}>Last 90 days</MenuItem>
            </Select>
          </FormControl>
          <Button variant="outlined" size="small" startIcon={<RefreshCw size={15} />} onClick={load}>
            Refresh
          </Button>
        </Stack>
      </Stack>

      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        <Chip size="small" label={`Backend: ${data.health.backend}`} color="success" variant="outlined" />
        <Chip size="small" label={`MongoDB: ${data.health.mongodb}`} color={data.health.mongodb === 'healthy' ? 'success' : 'error'} variant="outlined" />
        <Chip size="small" label={`Redis: ${data.health.redis}`} color={data.health.redis === 'healthy' ? 'success' : 'error'} variant="outlined" />
      </Stack>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 2 }}>
        <KpiCard label="Total Unique Users" value={m.totalUsers} />
        <KpiCard label="Total Customers" value={m.totalCustomers} />
        <KpiCard label="Total Drivers" value={m.totalDrivers} />
        <KpiCard label="Active Accounts" value={m.activeAccounts} color="success.main" />
        <KpiCard label="Blocked Accounts" value={m.blockedAccounts} color="error.main" />
        <KpiCard label="Suspended Accounts" value={m.suspendedAccounts} color="warning.main" />
        <KpiCard label="Soft-Deleted" value={m.deletedAccounts} color="text.secondary" />
        <KpiCard label="Active Sessions" value={m.activeSessions} color="secondary.main" />
        <KpiCard label="Today Registrations" value={m.todayRegistrations} />
        <KpiCard label="Last 7 Days" value={m.weekRegistrations} />
        <KpiCard label="Last 30 Days" value={m.monthRegistrations} />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '2fr 1fr' }, gap: 2 }}>
        <Paper sx={{ p: 2.5 }}>
          <Typography variant="h6" mb={2}>Registration Trends</Typography>
          <Box sx={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.registrationTrend}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                <XAxis dataKey="date" fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} />
                <RechartsTooltip />
                <Legend />
                <Line type="monotone" dataKey="count" name="Unique Users" stroke="#B45309" strokeWidth={2} />
                <Line type="monotone" dataKey="customers" name="Customers" stroke="#1D4ED8" strokeWidth={2} />
                <Line type="monotone" dataKey="drivers" name="Drivers" stroke="#16A34A" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </Box>
        </Paper>

        <Paper sx={{ p: 2.5 }}>
          <Typography variant="h6" mb={2}>Account Status Distribution</Typography>
          <Box sx={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.statusDistribution} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                  {data.statusDistribution.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </Box>
        </Paper>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 2 }}>
        <Paper sx={{ p: 2.5 }}>
          <Typography variant="h6" mb={2}>Customer vs Driver Profiles</Typography>
          <Box sx={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={roleDist}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                <XAxis dataKey="name" fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} />
                <RechartsTooltip />
                <Bar dataKey="value" fill="#B45309" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Box>
        </Paper>

        <Paper sx={{ p: 2.5, overflowX: 'auto' }}>
          <Typography variant="h6" mb={1.5}>Recent Admin Actions</Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Action</TableCell>
                <TableCell>Scope</TableCell>
                <TableCell>Time</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.recentAdminActions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3}>No recent actions.</TableCell>
                </TableRow>
              ) : (
                data.recentAdminActions.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>{a.action}</TableCell>
                    <TableCell>{a.scope ? <StatusBadge status={a.scope} /> : '—'}</TableCell>
                    <TableCell>{new Date(a.createdAt).toLocaleString()}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Paper>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 2 }}>
        <Paper sx={{ p: 2.5, overflowX: 'auto' }}>
          <Typography variant="h6" mb={1.5}>Recent Customers</Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Mobile</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.recentCustomers.length === 0 ? (
                <TableRow><TableCell colSpan={3}>No customers yet.</TableCell></TableRow>
              ) : (
                data.recentCustomers.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{c.fullName}</TableCell>
                    <TableCell>{c.maskedPhone}</TableCell>
                    <TableCell><StatusBadge status={c.accountStatus} /></TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Paper>

        <Paper sx={{ p: 2.5, overflowX: 'auto' }}>
          <Typography variant="h6" mb={1.5}>Recent Drivers</Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Mobile</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.recentDrivers.length === 0 ? (
                <TableRow><TableCell colSpan={3}>No drivers yet.</TableCell></TableRow>
              ) : (
                data.recentDrivers.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell>{d.fullName}</TableCell>
                    <TableCell>{d.maskedPhone}</TableCell>
                    <TableCell><StatusBadge status={d.accountStatus} /></TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Paper>
      </Box>
    </Stack>
  );
}
