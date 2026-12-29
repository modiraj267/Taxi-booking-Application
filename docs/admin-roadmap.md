# Admin Panel Roadmap (15 Modules)

Phase 1 ships only the **Dashboard** diagnostic view in `apps/admin` (React-admin Community, read-only health probes). Business CRUD, authentication, and writes are deferred. Server-side authorization will be enforced in NestJS in later phases.

## Single-user model note

The future Users / Customers view represents **one user account** with customer access and optional driver verification (`driverStatus`). **Driver suspension (`SUSPENDED`) stays distinct from a full account block (`BLOCKED`)**, so a suspended driver can keep customer access when appropriate. No staff controls belong in either mobile mode.

| # | Module | Status |
|---|---|---|
| 1 | Dashboard (local service diagnostics) | Active (Phase 1) |
| 2 | Customers (unified user view) | Planned |
| 3 | Driver verification | Planned |
| 4 | Live monitoring | Planned |
| 5 | Ride management | Planned |
| 6 | Manual assignment | Planned |
| 7 | Fares and commissions | Planned |
| 8 | Transactions | Planned |
| 9 | Refunds | Planned |
| 10 | Announcements | Planned |
| 11 | Analytics | Planned |
| 12 | Support (EspoCRM link) | Planned |
| 13 | Promo codes | Planned |
| 14 | Staff roles | Planned |
| 15 | Settings | Planned |
