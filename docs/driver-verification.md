# Driver Verification & Role Matrix

## State Machine
- `NOT_APPLIED → DRAFT` (user calls `POST /drivers/me/application`)
- `DRAFT → PENDING` (user submits with consent, personal fields, vehicle, and all 5 required docs)
- `PENDING → UNDER_REVIEW` (`DRIVER_REVIEWER` or `ADMIN`: `START_REVIEW`)
- `PENDING | UNDER_REVIEW → RESUBMISSION_REQUIRED` (`DRIVER_REVIEWER` or `ADMIN`: `REQUEST_CORRECTION` with required reason)
- `RESUBMISSION_REQUIRED → DRAFT (revision + 1)` (user opens corrected revision; previous revision & docs stay immutable)
- `UNDER_REVIEW → APPROVED` (`ADMIN` only: atomically updates `driver_profiles`, marks vehicle `APPROVED`, inserts `DRIVER` role while retaining `CUSTOMER`)
- `PENDING | UNDER_REVIEW → REJECTED` (`ADMIN` only: required reason, never grants `DRIVER` role)
- `APPROVED → SUSPENDED` (`ADMIN` only: required reason, deletes `DRIVER` role immediately, retains `CUSTOMER`)

## Manual Review vs Regulated KYC
Phase 4 implements **manual local staff review using synthetic documents only**. It does **not** perform government ID verification, DigiLocker/Aadhaar/Parivahan checks, OCR, or background screening.

## Production Blockers / Client Decisions Required
- Operating region and exact mandatory driver/vehicle document list
- Licensed KYC/background-check vendor and budget
- Legal retention, deletion, and transport-authority compliance rules
- Operational mode switching (Phase 5) and live driver dashboard (Phase 6)
