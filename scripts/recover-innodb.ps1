# Run only after reviewing the scope: changes the server default for newly created tables.
# No existing database is reset, dropped, converted, or edited.
param([switch]$Resume)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
function Invoke-Recovery([string]$Mode) {
  Push-Location (Join-Path $root 'apps/api')
  try {
    & node --env-file=.env --import tsx scripts/recover-innodb.ts $Mode
    if ($LASTEXITCODE -ne 0) { throw "Recovery stopped at $Mode. Preserve both databases and send the output." }
  } finally { Pop-Location }
}
Push-Location $root
try {
  if ($env:DATABASE_URL) { throw 'Remove the shell DATABASE_URL override first; use only the private apps/api/.env.' }
  if (Get-NetTCPConnection -LocalPort 5173,3001 -State Listen -ErrorAction SilentlyContinue) { throw 'Stop the app servers first.' }
  if (Test-Path -LiteralPath 'apps/api/.env.pre-innodb') { throw 'Recovery backup already exists. Do not overwrite it.' }
  if ($Resume) { Invoke-Recovery 'prepare-resume' } else { Invoke-Recovery 'prepare' }
  & (Join-Path $root 'scripts/test-integration.ps1')
  Write-Host '=== CREATE NEW APPLICATION DATABASE ===' -ForegroundColor Cyan
  $target = & node --env-file=apps/api/.env scripts/local-db-url.mjs --recovery-target
  if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($target)) { throw 'Invalid local source DB config' }
  try {
    $env:DATABASE_URL = $target
    & npx.cmd --yes pnpm@10.24.0 db:deploy
    if ($LASTEXITCODE -ne 0) { throw 'New schema migration failed. Do not reset either database.' }
  } finally {
    Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
  }
  Invoke-Recovery 'copy'
  Write-Host 'Legacy MyISAM database and its excluded orphan rows remain unchanged.' -ForegroundColor Cyan
  $confirm = Read-Host 'Review the row counts above. Type YES to switch only the app DATABASE_URL to pusat_mercis_uinma_innodb'
  if ($confirm -cne 'YES') { Write-Host 'New DB preserved; app still points at the original. Contact assistant before resuming.' -ForegroundColor Yellow; return }
  Invoke-Recovery 'activate'
  Invoke-Recovery 'verify-active'
  Write-Host 'SPRINT 5.1 INNODB RECOVERY PASS' -ForegroundColor Green
  git status --short
} finally { Pop-Location }
