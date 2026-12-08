import {
  AUTH_STORAGE_KEYS,
  clearAdminAuth,
  clearLegacyLocalAuth,
  clearStudentAuth,
  getAuthItem,
  setAuthItem,
  type BrowserStorage,
} from './authStorage';

function memoryStorage(): BrowserStorage {
  const data = new Map<string, string>();
  return {
    getItem(key) {
      return data.has(key) ? data.get(key)! : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    removeItem(key) {
      data.delete(key);
    },
  };
}

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)} but got ${String(actual)}`);
  }
}

const local = memoryStorage();
for (const key of AUTH_STORAGE_KEYS) {
  local.setItem(key, `legacy-${key}`);
}
local.setItem('unrelated', 'keep');
clearLegacyLocalAuth(local);
for (const key of AUTH_STORAGE_KEYS) {
  assertEqual(local.getItem(key), null, `legacy ${key} cleared`);
}
assertEqual(local.getItem('unrelated'), 'keep', 'other localStorage keys kept');

const session = memoryStorage();
setAuthItem('adminToken', 'sess-admin', session);
assertEqual(getAuthItem('adminToken', session), 'sess-admin', 'admin token in session');
assertEqual(local.getItem('adminToken'), null, 'admin token not copied to local');

clearAdminAuth(session);
assertEqual(getAuthItem('adminToken', session), null, 'admin logout clears session token');

setAuthItem('studentToken', 'sess-student', session);
setAuthItem('studentInfo', '{"name":"테스트"}', session);
setAuthItem('shopCart', '[{"productId":"1"}]', session);
assertEqual(getAuthItem('studentToken', session), 'sess-student', 'student token in session');

clearStudentAuth(session);
assertEqual(getAuthItem('studentToken', session), null, 'student logout clears token');
assertEqual(getAuthItem('studentInfo', session), null, 'student logout clears info');
assertEqual(getAuthItem('shopCart', session), null, 'student logout clears cart');

console.log('authStorage tests passed');
