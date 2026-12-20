# Pusat Mercis UINMA V3 — baseline

Civitas akademika UINMA; public catalogue, separate merchandise and print vendors; one shop/account; self registration, admin approval of vendor; approved vendors publish products without product-by-product approval. Buyer identity and email verification. Merchandise cart grouped by vendor; checkout per shop; print checkout separate. Direct vendor bank transfer, manual QRIS and pay on handover. Pickup and local delivery zones. Print rates set by vendor. Reviews by completed-order buyers only; internal chat, complaints and in-app notifications.

Platform commission from completed transactions. Proposal (not yet fixed): 5% of discounted merchandise/services excluding shipping; monthly invoice to vendor, manual settlement, refund adjustments and immutable rate snapshots. No escrow. No fake sales/ratings/statistics. Keep original Figma Poppins, #0F5132 and #FBBF24; restrained gradient, responsive light/dark and reduced-motion support. Deployment planned with one origin, HTTPS, private durable file storage, SMTP, backups and CI.

## Sprint 0 scope
Monorepo, preview landing, placeholders clearly labeled, API liveness/readiness, first non-destructive Prisma migration, health tests, documentation. Domain schema (users, vendor, catalog, orders, print, payments, commission, communication) and API contracts will be designed/migrated incrementally; not implemented here. No authentication, checkout, vendor operations or payments yet. Initial migration creates only app_settings plus Prisma bookkeeping.

## Ownership proposal
Diki: shared backend/auth, merchandise catalog, transaction/payment and commission. Caca: print backend, files and print order handling; jointly define common DB/API. Risma: marketplace UI, buyer and merchandise vendor. Gaisan: print UI and admin UI. Risma/Gaisan jointly define design system. Dika: PM, scope, ClickUp, timeline, risk, QA coordination and deployment. Confirm cross-cutting modules before assignment. All members review/test their actual work. Do not label generated starter code as another member's personal implementation.
