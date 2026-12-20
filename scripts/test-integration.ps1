$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
$previous = $env:DATABASE_URL
try {
  # The private file is read in memory. Neither URL nor credentials are printed.
  $testUrl = & node --env-file=apps/api/.env scripts/local-db-url.mjs --test
  if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($testUrl)) { throw 'Only the local Mercis development database is supported.' }
  $env:DATABASE_URL = $testUrl
  Write-Host '=== ISOLATED DATABASE: pusat_mercis_uinma_test_innodb ===' -ForegroundColor Cyan
  & npx.cmd --yes pnpm@10.24.0 db:deploy
  if ($LASTEXITCODE -ne 0) { throw 'Test DB migration failed. Check MySQL database creation permission; never reset the main database.' }
  Push-Location 'apps/api'
  try {
    & node --env-file=.env --import tsx scripts/verify-schema.ts
    if ($LASTEXITCODE -ne 0) { throw 'InnoDB verification failed; no test fixture executed.' }
  } finally { Pop-Location }
  foreach ($suite in @('auth','marketplace','commerce','payments','print','operations','business','promo')) {
    & npx.cmd --yes pnpm@10.24.0 --filter '@mercis/api' "test:$suite"
    if ($LASTEXITCODE -ne 0) { throw "Integration failed: $suite. Send the error output." }
  }
  Write-Host 'ISOLATED INTEGRATION PASS' -ForegroundColor Green
} finally {
  $env:DATABASE_URL = $previous
  Pop-Location
}
