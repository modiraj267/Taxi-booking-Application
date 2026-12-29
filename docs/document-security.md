# Private Document Security (Phase 4)

## Local Development Controls Implemented
- **Private storage directory:** `PRIVATE_STORAGE_DIR` (defaults to `.private-uploads/`, ignored by Git, outside any web root).
- **Content verification:** Magic-byte sniffing (`detectVerifiedDocumentMime`) permits only valid JPEG (`FF D8 FF`), PNG (`89 50 4E 47 0D 0A 1A 0A`), and PDF (`%PDF-`). Explicitly rejects SVG, XML, HTML, scripts, executables, and spoofed MIME headers.
- **Opaque naming & traversal guards:** Files saved under `<48-hex-chars>.(jpg|png|pdf)`. Client filenames are never used on disk. `path.resolve` prefix check + `lstat`/`realpath` symlink guard enforce containment.
- **Atomic writes:** Writes to `staging/<key>.tmp` with mode `0600`, then `fs.rename` to `objects/<key>`. Orphan staging cleanup helper available.
- **Bounded limits:** Single file upload, 10 MB max (`413` above limit), max 10 documents per application.
- **Private delivery:** Authenticated owner or staff endpoint only; `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, safe `Content-Disposition: inline; filename="document.<ext>"`. Every staff document view writes an `audit_events` row.
- **Safe previews:** Mobile and web preview JPEG/PNG directly; PDFs are **never** embedded inside an untrusted WebView/iframe.
- **Integrity:** SHA-256 recorded per file (integrity checksum only, not authenticity).
- **No CRM leakage:** Zero raw documents, storage keys, SHA-256 hashes, or ID numbers are sent to EspoCRM or Socket.IO.

## Production Blockers
- Move local filesystem storage to encrypted private object storage (KMS-backed S3/R2/GCS) with lifecycle retention policies.
- Add asynchronous malware scanning (e.g., ClamAV) before staff review.
- Enforce TLS everywhere and configure WAF upload rate limits.
