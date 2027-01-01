import Chip from '@mui/material/Chip';

const COLORS: Record<string, 'success' | 'warning' | 'error' | 'default' | 'info'> = {
  ACTIVE: 'success',
  HEALTHY: 'success',
  SUCCESS: 'success',
  VERIFIED: 'success',
  REJECTED: 'error',
  PENDING_VERIFICATION: 'warning',
  SUSPENDED: 'warning',
  DEGRADED: 'warning',
  BLOCKED: 'error',
  DELETED: 'error',
  FAILURE: 'error',
  UNAVAILABLE: 'error',
  NOT_CONFIGURED: 'default',
  REVOKED: 'default',
  CUSTOMER: 'info',
  DRIVER: 'warning',
  ADMIN: 'info',
  SUPER_ADMIN: 'error',
};

export function StatusBadge({ status }: { status: string }) {
  const key = status.toUpperCase();
  const label = key.replace(/_/g, ' ');
  return (
    <Chip
      size="small"
      label={label}
      color={COLORS[key] ?? 'default'}
      variant="outlined"
      sx={{ fontWeight: 600, fontSize: '0.7rem', height: 22 }}
    />
  );
}
