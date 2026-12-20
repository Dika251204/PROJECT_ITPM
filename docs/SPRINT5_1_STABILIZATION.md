# Sprint 5.1 - Stabilization
Baseline: Sprint 5 operations (all earlier sprints preserved).

## Changes mapped to the Codex audit
- BUG-01: expiry scheduler catches synchronous and asynchronous failures; avoids concurrent executions.
- BUG-02: explicit admin review buttons and confirmation; no implicit Enter approval.
- BUG-03: unsaved quantity blocks checkout; server compares full variant, quantity and integer price snapshot under buyer lock and on idempotent retries.
- BUG-04: cancelled, expired, paid or submitted orders do not show instructions for initiating a new digital payment.
- BUG-05: SMTP transport for deployment with explicit HTTPS origin, TLS and credentials; loopback development still uses private mail outbox. Do not commit SMTP secrets.
- BUG-06: per-submission UUID, stale-review rejection, persistent proof history; current existing proof backfilled. Older overwritten revisions cannot be recovered.
- BUG-07: paginated buyer/vendor orders, print orders and account applications, 25 rows per page.
- BUG-08: PDF structural parse, actual page count, size and common active-content checks; not malware detection. Some legitimate interactive/encrypted PDFs intentionally rejected.
- BUG-09: full JPEG decoding, bounds on size and dimensions. Existing stored files are not revalidated by migration.
- BUG-10: lists identify whether the private document still exists, hiding the download action when purged.
- BUG-11: rejected buyers and vendors can correct application data and reapply.
- BUG-12: auth state refreshed after verification and reset.
- BUG-13: payment session resolved before acquiring transaction locks.
- BUG-14: notification links target the particular order, conversation or support ticket, with ownership checked by backend.
- BUG-15: delivery orders have appropriate READY wording.
- Additional: narrow-screen CSS, shared PaymentMethod alignment, initial in-stock selection and price display.

## Database and compatibility
Migration adds payment revision and history; changes are additive, including copying current proofs. Retain a database backup before migrating. The installer refuses a dirty tree or source hash mismatch and does not overwrite .env, reset a database, or replace the project's lockfile from the audit archive. Dependencies are installed using the local lockfile. Source backup is stored outside the repository. 
Integration suites now require local database `pusat_mercis_uinma_test`: run `powershell -ExecutionPolicy Bypass -File scripts/test-integration.ps1` from project root. Uses DATABASE_URL in memory, changes only the database name in a child process context, runs migrations and randomized fixtures/cleanup, restores the original environment, and leaves the test database for future testing. Creation requires MySQL privileges. Only after integration passes does installer apply migration to the main dev DB.
 
## Validation status and remaining work
Verified in build workspace: frontend/backend TypeScript, frontend build, 23 unit tests, Prisma schema validation. MySQL integration and manual browser checks need to run on the Windows laptop. Local tests cover test mail configuration, not delivery via real SMTP. Real domain/SMTP, dependency advisory review, production secrets/HTTPS, backup restoration, malware scanning, privacy and proof retention policy, storage capacity and release QA remain for Sprint 7. Review product/print flows and test at 320px and desktop before signoff. Payment history is stored internally; no admin dispute review history UI yet. No GitHub/ClickUp changes as part of installation.
