import test from 'node:test';
import assert from 'node:assert/strict';
import {
  StorageLike,
  validateSetupInput,
  validatePasswordChangeInput,
  setupAdminAccount,
  hasAdminAccount,
  getAdminAccount,
  authenticateAdmin,
  changeAdminPassword,
  isSessionRemembered,
  clearAdminSession,
  getInitials,
  ADMIN_ACCOUNT_KEY,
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

test('validateSetupInput rejects empty fields, short passwords, and mismatches', () => {
  assert.equal(validateSetupInput({ name: '', email: 'a@b.com', password: 'secret', confirmPassword: 'secret' }).valid, false);
  assert.equal(validateSetupInput({ name: 'Admin', email: '', password: 'secret', confirmPassword: 'secret' }).valid, false);
  assert.equal(validateSetupInput({ name: 'Admin', email: 'a@b.com', password: '123', confirmPassword: '123' }).valid, false);
  assert.equal(validateSetupInput({ name: 'Admin', email: 'a@b.com', password: 'password1', confirmPassword: 'password2' }).valid, false);
  assert.equal(validateSetupInput({ name: 'Admin', email: 'a@b.com', password: 'password1', confirmPassword: 'password1' }).valid, true);
});

test('setupAdminAccount hashes password without storing plaintext and authenticates', async () => {
  const storage = new MemoryStorage();
  assert.equal(hasAdminAccount(storage), false);

  const account = await setupAdminAccount(
    { name: 'Jane Doe', email: 'admin@workforce.com', password: 'mySecurePassword123' },
    storage
  );

  assert.equal(hasAdminAccount(storage), true);
  assert.equal(account.name, 'Jane Doe');
  assert.equal(account.email, 'admin@workforce.com');

  const storedRaw = storage.getItem(ADMIN_ACCOUNT_KEY)!;
  assert.equal(storedRaw.includes('mySecurePassword123'), false);

  const badPass = await authenticateAdmin('admin@workforce.com', 'wrongpass', false, storage);
  assert.equal(badPass.success, false);

  const badEmail = await authenticateAdmin('other@workforce.com', 'mySecurePassword123', false, storage);
  assert.equal(badEmail.success, false);

  const goodLogin = await authenticateAdmin('ADMIN@workforce.com', 'mySecurePassword123', true, storage);
  assert.equal(goodLogin.success, true);
  assert.equal(isSessionRemembered(storage), true);

  clearAdminSession(storage);
  assert.equal(isSessionRemembered(storage), false);
});

test('changeAdminPassword verifies current password and updates hash', async () => {
  const storage = new MemoryStorage();
  await setupAdminAccount(
    { name: 'Admin User', email: 'admin@test.com', password: 'oldPassword1' },
    storage
  );

  const invalidChange = await changeAdminPassword('wrongCurrent', 'newPassword2', storage);
  assert.equal(invalidChange.success, false);

  const validChange = await changeAdminPassword('oldPassword1', 'newPassword2', storage);
  assert.equal(validChange.success, true);
  assert.ok(getAdminAccount(storage));

  const oldLogin = await authenticateAdmin('admin@test.com', 'oldPassword1', false, storage);
  assert.equal(oldLogin.success, false);

  const newLogin = await authenticateAdmin('admin@test.com', 'newPassword2', false, storage);
  assert.equal(newLogin.success, true);
});

test('validatePasswordChangeInput checks rules', () => {
  assert.equal(validatePasswordChangeInput({ currentPassword: '', newPassword: 'abcdef', confirmNewPassword: 'abcdef' }).valid, false);
  assert.equal(validatePasswordChangeInput({ currentPassword: 'old', newPassword: '123', confirmNewPassword: '123' }).valid, false);
  assert.equal(validatePasswordChangeInput({ currentPassword: 'old', newPassword: 'abcdef', confirmNewPassword: 'abcdeg' }).valid, false);
  assert.equal(validatePasswordChangeInput({ currentPassword: 'abcdef', newPassword: 'abcdef', confirmNewPassword: 'abcdef' }).valid, false);
  assert.equal(validatePasswordChangeInput({ currentPassword: 'oldPassword', newPassword: 'newPassword', confirmNewPassword: 'newPassword' }).valid, true);
});

test('getInitials generates clean avatar initials', () => {
  assert.equal(getInitials('Sarah Jenkins'), 'SJ');
  assert.equal(getInitials('Admin'), 'AD');
  assert.equal(getInitials(''), 'AD');
});
