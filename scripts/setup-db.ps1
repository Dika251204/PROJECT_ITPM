$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$envPath = Join-Path $root 'apps\api\.env'
if (-not (Test-Path $envPath)) {
  $user = Read-Host 'MySQL username (Enter = root)'
  if ([string]::IsNullOrWhiteSpace($user)) { $user = 'root' }
  $port = Read-Host 'MySQL port (Enter = 3306)'
  if ([string]::IsNullOrWhiteSpace($port)) { $port = '3306' }
  if ($port -notmatch '^\d+$' -or [int]$port -lt 1 -or [int]$port -gt 65535) { throw 'Port invalid' }
  $secure = Read-Host 'MySQL password (Enter jika kosong)' -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr); $u = [Uri]::EscapeDataString($user); $p = [Uri]::EscapeDataString($password); $url = "mysql://${u}:${p}@127.0.0.1:${port}/pusat_mercis_uinma_innodb"; [IO.File]::WriteAllLines($envPath, @('HOST=127.0.0.1','PORT=3001',('DATABASE_URL="'+$url+'"')), (New-Object System.Text.UTF8Encoding($false))) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); Remove-Variable password,p,url -ErrorAction SilentlyContinue }
} else { Write-Host 'Using existing private apps/api/.env; not overwritten.' }
Push-Location $root
try {
  if ($env:DATABASE_URL) { throw 'Remove DATABASE_URL override; this script uses the private local .env.' }
  & node --env-file=apps/api/.env scripts/local-db-url.mjs --verify-main
  if ($LASTEXITCODE -ne 0) { throw 'Expected recovered local InnoDB database; do not migrate the legacy schema.' }
  & npx.cmd --yes pnpm@10.24.0 --filter '@mercis/api' db:generate
  if ($LASTEXITCODE -ne 0) { throw 'Prisma generation failed.' }
  & npx.cmd --yes pnpm@10.24.0 --filter '@mercis/api' db:preflight
  if ($LASTEXITCODE -ne 0) { throw 'Database defaults preflight failed. Do not reset database.' }
  & npx.cmd --yes pnpm@10.24.0 db:deploy; if ($LASTEXITCODE -ne 0) { throw 'Migration failed. Check MySQL configuration; do not reset the database.' }; & npx.cmd --yes pnpm@10.24.0 --filter '@mercis/api' db:verify; if ($LASTEXITCODE -ne 0) { throw 'Schema verification failed.' }; Write-Host 'DATABASE MIGRATION PASS' -ForegroundColor Green } finally { Pop-Location }
