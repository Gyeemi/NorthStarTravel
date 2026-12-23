/**
 * Create (or reset) an admin account from the command line.
 *   npm run create-admin -- --email you@example.com --name "Your Name" [--role super_admin|content_admin]
 * The password is read from the ADMIN_PASSWORD env var or prompted for (hidden input).
 * Add --reset to change the password of an existing account.
 */
import readline from 'node:readline';
import { pool, query } from '../db/pool.js';
import { migrate } from '../db/migrate.js';
import { hashPassword, passwordSchema } from '../routes/auth.js';
import { isValidRole } from '../lib/permissions.js';

function arg(name: string) {
  const i = process.argv.indexOf('--' + name);
  return i > -1 ? process.argv[i + 1] : undefined;
}

function promptHidden(q: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const w = (rl as any)._writeToOutput;
    (rl as any)._writeToOutput = function (s: string) {
      if (s.includes(q)) w.call(rl, s);
    };
    rl.question(q, (a) => {
      rl.close();
      console.log();
      resolve(a);
    });
  });
}

async function main() {
  const email = arg('email');
  if (!email) throw new Error('Usage: npm run create-admin -- --email you@example.com --name "Your Name" [--role super_admin] [--reset]');
  const role = arg('role') ?? 'super_admin';
  if (!isValidRole(role)) throw new Error(`Unknown role "${role}"`);
  const password = process.env.ADMIN_PASSWORD || (await promptHidden('Password (min 10 chars, upper+lower+number): '));
  const parsed = passwordSchema.safeParse(password);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);
  await migrate();
  const hash = await hashPassword(password);
  const existing = (await query('SELECT id FROM users WHERE lower(email)=lower($1)', [email])).rows[0];
  if (existing) {
    if (!process.argv.includes('--reset')) throw new Error('A user with that email already exists. Add --reset to change their password.');
    await query('UPDATE users SET password_hash=$2, active=true, failed_logins=0, locked_until=NULL, updated_at=now() WHERE id=$1', [existing.id, hash]);
    console.log(`Password updated for ${email}.`);
  } else {
    await query('INSERT INTO users(email,name,role,password_hash) VALUES ($1,$2,$3,$4)', [email, arg('name') ?? email.split('@')[0], role, hash]);
    console.log(`Created ${role} account for ${email}.`);
  }
}
main()
  .catch((e) => {
    console.error('Error:', e.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
