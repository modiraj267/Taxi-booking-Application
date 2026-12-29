import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import type { ReactNode } from 'react';

export function StatCard({
  label,
  value,
  sublabel,
  icon,
  accent,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: ReactNode;
  accent?: string;
}) {
  return (
    <Paper sx={{ p: 2.25, height: '100%' }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1.5}>
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            {label}
          </Typography>
          <Typography variant="h4" sx={{ mt: 0.75, fontVariantNumeric: 'tabular-nums' }}>
            {value}
          </Typography>
          {sublabel ? (
            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
              {sublabel}
            </Typography>
          ) : null}
        </Box>
        <Box
          sx={{
            p: 1,
            borderRadius: 2,
            bgcolor: accent ? `${accent}1A` : 'action.hover',
            color: accent ?? 'text.secondary',
            display: 'flex',
          }}
        >
          {icon}
        </Box>
      </Stack>
    </Paper>
  );
}
