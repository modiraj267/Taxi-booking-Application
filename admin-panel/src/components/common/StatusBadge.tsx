import Chip from '@mui/material/Chip';

const STATUS_MAP: Record<string, { color: 'default' | 'success' | 'warning' | 'error' | 'info'; label?: string }> = {
  ACTIVE: { color: 'success' },
  APPROVED: { color: 'success' },
  ACCEPTED: { color: 'success' },
  RESOLVED: { color: 'success' },
  COMPLETED: { color: 'success' },
  PENDING: { color: 'warning' },
  PENDING_VERIFICATION: { color: 'warning', label: 'Pending Verification' },
  VERIFIED: { color: 'success', label: 'Verified' },
  UNDER_REVIEW: { color: 'info', label: 'Under Review' },
  IN_PROGRESS: { color: 'info', label: 'In Progress' },
  WAITING_FOR_CUSTOMER: { color: 'warning', label: 'Waiting' },
  RESUBMISSION_REQUIRED: { color: 'warning', label: 'Correction Needed' },
  CORRECTION_REQUIRED: { color: 'warning', label: 'Correction Needed' },
  REJECTED: { color: 'error' },
  SUSPENDED: { color: 'error' },
  BLOCKED: { color: 'error' },
  URGENT: { color: 'error' },
  HIGH: { color: 'warning' },
  MEDIUM: { color: 'info' },
  LOW: { color: 'default' },
  OPEN: { color: 'warning' },
  CLOSED: { color: 'default' },
  DRAFT: { color: 'default' },
  NOT_APPLIED: { color: 'default', label: 'Not Applied' },
  ONLINE: { color: 'success' },
  OFFLINE: { color: 'default' },
};

export function StatusBadge({ value }: { value: string }) {
  const cfg = STATUS_MAP[value] ?? { color: 'default' as const };
  const label = cfg.label ?? value.replace(/_/g, ' ');
  return (
    <Chip
      size="small"
      color={cfg.color}
      variant="outlined"
      label={label}
      sx={{ fontWeight: 600, fontSize: '0.72rem', textTransform: 'capitalize' }}
    />
  );
}
