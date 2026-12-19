# Sprint 5.1 - InnoDB recovery (local development)
Observed on Windows: server default MyISAM; the old application DB has 26 MyISAM tables and zero foreign keys, and the old test DB has 27 MyISAM tables and zero foreign keys. Operations cleanup failed because cascade deletion was not enforced. MyISAM also does not provide transactional rollback and row locking guarantees.

## Recovery policy
- Do not drop, reset, convert, or remove anything from `pusat_mercis_uinma` or `pusat_mercis_uinma_test`.
- Persist default_storage_engine=InnoDB in the local MySQL server. This is a server-wide default for *new* tables, not a conversion of existing tables. Requires the appropriate server privilege.
- Migrate a new isolated schema `pusat_mercis_uinma_test_innodb`; require 27 InnoDB tables, 31 foreign keys, 9 successful migrations. The six integration suites run here, including a real foreign-key and transaction rollback assertion and unchanged notification cleanup assertions.
- Only after tests pass, migrate a clean application schema `pusat_mercis_uinma_innodb`. Preserve original user IDs, password hashes, valid relationships and other valid rows. Copy in parent-first order and verify counts. Do not carry forward orphaned rows with missing parents; those remain accessible in the unchanged legacy DB. The copy is atomic in the new InnoDB schema. The old test schema remains unchanged too.
- The original migration files and their checksums remain unchanged. The new DB executes the same nine migrations using the corrected server default.
- Only after displaying row counts and receiving an explicit YES, back up private `.env` as ignored `.env.pre-innodb` and change its database name. No password or other configuration is intentionally altered or exposed. This backup contains credentials and must not be shared.
- The API gates business requests and expiry tasks on InnoDB and existing required foreign keys; health stays available, and readiness returns 503 if the schema is incompatible.
- Run future integrations from project root with `powershell.exe -ExecutionPolicy Bypass -File scripts/test-integration.ps1`. If a recovery attempt fails, do not rerun the whole recovery blindly: new databases may already exist. Do not delete any database; send the logs.
- Legacy schema held on same server is not an independent backup. For important data, also maintain an offline backup and test restoration.

## Validation
TypeScript including recovery script, production frontend build, and existing unit tests pass in the build workspace. Full MySQL recovery and six integration suites must run on the actual local WAMP instance. No migration of production data is attempted.

## Resume after real concurrent checkout test
The first InnoDB run created the isolated InnoDB schema and verified 31 foreign keys; auth and marketplace passed, but the two concurrent checkout responses included an unexpected status. Prisma 7 driver raw-query deadlock errors can be wrapped as P2010 with the MySQL code nested in `meta.driverAdapterError.cause.originalCode`. The shared conflict classifier now recognizes only known transaction conflict codes, preserving unrelated errors as errors. The stock assertion and expected single-success/HTTP-409 outcome are not relaxed. If an unrecognized transaction error still occurs, integration-only output includes the response status and safe error identifiers. The unit tests for this classification pass, but the real MySQL rerun is still required.
Use `scripts/recover-innodb.ps1 -Resume` only when the new isolated test schema already exists, fixture cleanup is complete, and the new application database does not yet exist. Resume verifies the test schema, checks it is clean, and runs all six suites again before creating the new application database. It never resets the original or test database.
