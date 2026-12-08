import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAdminPasswordFromEnv, passwordsEqual } from './adminPassword';

assert.equal(passwordsEqual('same-secret', 'same-secret'), true);
assert.equal(passwordsEqual('same-secret', 'other-secret'), false);
assert.equal(passwordsEqual('short', 'longer-value'), false);

const previous = process.env.ADMIN_PASSWORD;
delete process.env.ADMIN_PASSWORD;
assert.equal(getAdminPasswordFromEnv(), undefined);
process.env.ADMIN_PASSWORD = 'from-env';
assert.equal(getAdminPasswordFromEnv(), 'from-env');
if (previous === undefined) {
  delete process.env.ADMIN_PASSWORD;
} else {
  process.env.ADMIN_PASSWORD = previous;
}

const authController = readFileSync(
  join(__dirname, '../controllers/auth.controller.ts'),
  'utf8',
);
assert.equal(authController.includes('defaultPassword'), false);
assert.equal(/ADMIN_PASSWORD\s*=/.test(authController), false);

console.log('adminPassword tests passed');
