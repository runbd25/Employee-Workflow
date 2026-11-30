import test from 'node:test';
import assert from 'node:assert/strict';
import {
  StorageLike,
  FIXED_ADMIN_USERNAME,
  FIXED_ADMIN_PASSWORD,
  authenticateAdmin,
  isSessionRemembered,
  clearAdminSession,
  getAdminAccount,
  getInitials,
} from './auth';

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

test('fixed single-admin login validates exact credentials and case-sensitive password', () => {
  const storage = new MemoryStorage();
  assert.equal(FIXED_ADMIN_USERNAME, 'admin@runbd');
  assert.equal(FIXED_ADMIN_PASSWORD, 'Run@#26BD');
  assert.equal(isSessionRemembered(storage), false);

  const emptyUser = authenticateAdmin('   ', 'Run@#26BD', storage);
  assert.equal(emptyUser.success, false);

  const emptyPass = authenticateAdmin('admin@runbd', '', storage);
  assert.equal(emptyPass.success, false);

  const wrongUser = authenticateAdmin('other@runbd', 'Run@#26BD', storage);
  assert.equal(wrongUser.success, false);
  assert.equal(isSessionRemembered(storage), false);

  // Password must be case-sensitive
  const wrongCasePass = authenticateAdmin('admin@runbd', 'run@#26bd', storage);
  assert.equal(wrongCasePass.success, false);
  assert.equal(isSessionRemembered(storage), false);

  // Exact match logs in and persists session across refreshes until logout
  const validLogin = authenticateAdmin('  admin@runbd  ', 'Run@#26BD', storage);
  assert.equal(validLogin.success, true);
  assert.equal(validLogin.account?.email, 'admin@runbd');
  assert.equal(isSessionRemembered(storage), true);
  assert.equal(getAdminAccount().email, 'admin@runbd');

  clearAdminSession(storage);
  assert.equal(isSessionRemembered(storage), false);
});

test('getInitials generates clean avatar initials', () => {
  assert.equal(getInitials('RunBD Admin'), 'RA');
  assert.equal(getInitials('Sarah Jenkins'), 'SJ');
  assert.equal(getInitials('Admin'), 'AD');
  assert.equal(getInitials(''), 'AD');
});
