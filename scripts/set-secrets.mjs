// Asks for the Neon values one by one and uploads them to the Cloudflare Worker.
// Run: node scripts/set-secrets.mjs   (paste each value, press Enter; leave blank to skip)
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline/promises';

const ask = createInterface({ input: process.stdin, output: process.stdout });
const questions = [
  ['DATABASE_URL', 'Neon > Connect > copy the connection string'],
  ['NEON_AUTH_BASE_URL', 'Neon > Better Auth > copy the Auth URL'],
  ['BOMAS_STORAGE_ENDPOINT', 'Neon > Object storage > endpoint'],
  ['BOMAS_STORAGE_REGION', 'Neon > Object storage > region'],
  ['BOMAS_STORAGE_ACCESS_KEY', 'Neon > Object storage > access key ID'],
  ['BOMAS_STORAGE_SECRET_KEY', 'Neon > Object storage > secret key (create a new key if it is hidden)'],
];

function upload(name, value) {
  const result = spawnSync('npx.cmd', ['wrangler', 'secret', 'put', name], { input: value + '\n', stdio: ['pipe', 'ignore', 'inherit'], shell: true });
  console.log(result.status === 0 ? `  ✓ ${name} saved` : `  ✗ ${name} failed`);
}

for (const [name, hint] of questions) {
  const value = (await ask.question(`\n${name}\n  (${hint})\n> `)).trim();
  if (value) upload(name, value);
  else console.log(`  - ${name} skipped`);
}
// Signs studio logins; a fresh random one only means signing in again.
upload('NEON_AUTH_COOKIE_SECRET', randomBytes(48).toString('base64url'));
// Leftovers copied over from Vercel.
for (const name of ['NX_DAEMON', 'TURBO_CACHE', 'TURBO_DOWNLOAD_LOCAL_ENABLED', 'TURBO_REMOTE_ONLY', 'TURBO_RUN_SUMMARY', 'VERCEL', 'BOMAS_ADMIN_EMAIL']) {
  spawnSync('npx.cmd', ['wrangler', 'secret', 'delete', name], { input: 'y\n', stdio: ['pipe', 'ignore', 'ignore'], shell: true });
}
console.log('\nDone. Tell Claude to test the site.');
ask.close();
