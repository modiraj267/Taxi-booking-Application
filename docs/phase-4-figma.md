# Phase 4 — Figma Audit (Driver Onboarding & Verification)

- **Primary Figma URL:** `https://www.figma.com/design/8iMKO7tfYdEQH8ChnQfBki/Taxi-Booking-Ride-app--Copy-?node-id=318-8434&t=Hw4Y1GAI8X4Orff7-0`
- **File key:** `8iMKO7tfYdEQH8ChnQfBki` (starting node `318:8434`)
- **Access status:** `BLOCKED` — verified earlier with Figma MCP (`whoami` succeeded on View seat, starter tier; `get_metadata` / `get_variable_defs` returned `Figma could not access the requested file.`). File key was not retried per policy.
- **UI approach used:** Reused the existing provisional design system (`packages/theme` & `packages/ui`): quiet stone/graphite neutral ramp (`#F5F5F3` canvas, `#FFFFFF` cards, hairline borders), cobalt driver accent (`#2563EB` / `#1D4ED8`) for onboarding progress & driver-status cues, sentence case, `tabular-nums`, keyboard-safe forms, and zero invented pixel claims.
- **Implemented screens:** `/driver-apply` (intro/consent), `/driver-apply/personal`, `/driver-apply/vehicle`, `/driver-apply/documents`, `/driver-apply/review`, `/driver-apply/status`, plus `apps/admin` staff login + review detail modal.
