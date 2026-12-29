# Rollback & Data Preservation

## Preserved Backups

- A sanitized rollback snapshot (no `.env` secrets, no `node_modules`) of the previous NestJS backend, shared packages, admin app, and infrastructure configs is stored at:
  `C:\Users\modir\.gemini\antigravity\brain\53d78fb7-6617-43e0-840a-6a35dc450aeb\scratch\rollback-snapshot\`
- A snapshot of the intermediate full Express + CRM + KYC backend is stored inside `prev-express-backend/` within that same directory.
- Existing WSL Docker PostgreSQL volumes (`taxi-phase1_postgres_data`) were **NOT** deleted.

## How to Roll Back

1. Stop running Node / Metro processes.
2. Restore files from the rollback snapshot directory if needed.
3. For PostgreSQL data recovery, reconnect the original Docker Compose `postgres` service inside WSL (volume remains intact).
