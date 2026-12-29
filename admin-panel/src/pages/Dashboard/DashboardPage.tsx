import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { CarFront, UserCheck, Users } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { StatCard } from '../../components/cards/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { adminApi, AdminApiError } from '../../services/api';
import type { DashboardData } from '../../types';

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .dashboard(14)
      .then(setData)
      .catch((e) => setError(e instanceof AdminApiError ? e.message : 'Failed to load dashboard metrics.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Stack spacing={2.5}>
        <Grid container spacing={2}>
          {[1, 2, 3].map((i) => (
            <Grid item xs={12} sm={4} key={i}>
              <Skeleton variant="rounded" height={116} />
            </Grid>
          ))}
        </Grid>
        <Skeleton variant="rounded" height={280} />
      </Stack>
    );
  }

  if (error || !data) {
    return <Alert severity="error">{error ?? 'Dashboard unavailable.'}</Alert>;
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4">Overview</Typography>
        <Typography variant="body2" color="text.secondary">
          Live metrics directly from MongoDB (updated {new Date(data.generatedAt).toLocaleTimeString()}).
        </Typography>
      </Box>

      <Grid container spacing={2.5}>
        <Grid item xs={12} sm={4}>
          <StatCard
            label="Total Registered Users"
            value={data.metrics.totalUsers}
            sublabel="Unique verified identities"
            icon={<Users size={20} />}
            accent="#B45309"
          />
        </Grid>
        <Grid item xs={12} sm={4}>
          <StatCard
            label="Total Customers"
            value={data.metrics.totalCustomers}
            sublabel="Customer App accounts"
            icon={<UserCheck size={20} />}
            accent="#16A34A"
          />
        </Grid>
        <Grid item xs={12} sm={4}>
          <StatCard
            label="Total Driver Accounts"
            value={data.metrics.totalDrivers}
            sublabel="Driver App applicant profiles"
            icon={<CarFront size={20} />}
            accent="#1D4ED8"
          />
        </Grid>
      </Grid>

      <Paper sx={{ p: 2.5 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          Registration Trend (Last 14 Days)
        </Typography>
        {data.registrationTrend.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>
            No registrations recorded in the selected period yet.
          </Typography>
        ) : (
          <Box sx={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <AreaChart data={data.registrationTrend}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="date" fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} />
                <Tooltip />
                <Area type="monotone" dataKey="count" stroke="#B45309" fill="#B4530933" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </Box>
        )}
      </Paper>

      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={6}>
          <Paper sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ mb: 1.5 }}>
              Recent Customers
            </Typography>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Phone</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.recentCustomers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} align="center">
                      No customers registered yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  data.recentCustomers.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>{c.fullName}</TableCell>
                      <TableCell>{c.maskedPhone}</TableCell>
                      <TableCell>
                        <StatusBadge value={c.accountStatus} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Paper>
        </Grid>

        <Grid item xs={12} lg={6}>
          <Paper sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ mb: 1.5 }}>
              Recent Drivers
            </Typography>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>City</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.recentDrivers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} align="center">
                      No drivers registered yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  data.recentDrivers.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell>{d.fullName}</TableCell>
                      <TableCell>{d.city ?? '—'}</TableCell>
                      <TableCell>
                        <StatusBadge value={d.verificationStatus} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Paper>
        </Grid>
      </Grid>
    </Stack>
  );
}
