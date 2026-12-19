// Invoked from PowerShell with --env-file; never log database credentials.
try {
  const u = new URL(process.env.DATABASE_URL);
  if (u.protocol !== 'mysql:' || !['127.0.0.1','localhost'].includes(u.hostname) ||
      !['/pusat_mercis_uinma','/pusat_mercis_uinma_innodb'].includes(u.pathname) || process.env.NODE_ENV === 'production') throw new Error('not local dev');
  if (process.argv[2] === '--test') {
    u.pathname = '/pusat_mercis_uinma_test_innodb';
    process.stdout.write(u.toString());
  } else if (process.argv[2] === '--verify-main') {
    if(u.pathname !== '/pusat_mercis_uinma_innodb') throw new Error('not recovered database');
    console.log('LOCAL INNODB CONFIGURATION VERIFIED');
  } else if (process.argv[2] === '--recovery-target') {
    if(u.pathname !== '/pusat_mercis_uinma') process.exit(1);
    u.pathname = '/pusat_mercis_uinma_innodb';
    process.stdout.write(u.toString());
  }
} catch {
  console.error('Expected local MySQL development configuration.');
  process.exitCode = 1;
}
