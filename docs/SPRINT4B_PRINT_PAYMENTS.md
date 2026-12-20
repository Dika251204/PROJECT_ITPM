# Sprint 4B — Print payments and delivery
- Reuse vendor checkout settings, delivery zones, order payments and commission snapshot. One additive migration adds checked_at to print order details.
- Print bank/QRIS: vendor downloads and verifies page count before payment instructions or proof become accessible. Wrong count must be cancelled before funds are received. Cash workflow remains compatible.
- Buyer confirms server quote including shipping; selected zone and payment instructions are snapshotted at order creation. Payment confirmation is manual; proof pending or paid orders cannot be cancelled automatically.
- Shared payment endpoints authorize owners and approved vendor role; admin has no payment proof or PDF access. No payment gateway. Refunds remain manual outside this app. Existing PDF validation is basic and does not scan malware.
- Run installer from clean develop after Sprint 4A commit. Run all existing test suites including extended print integration. Use only dummy documents and dummy payment settings for local tests.
