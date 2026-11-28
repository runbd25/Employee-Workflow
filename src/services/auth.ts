import { AdminAccount } from '../types';

export const ADMIN_ACCOUNT_KEY = 'workforce_admin_account_v1';
export const ADMIN_SESSION_KEY = 'workforce_admin_session_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageLike {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  throw new Error('localStorage is not available');
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function hashPassword(
  password: string,
  existingSaltHex?: string
): Promise<{ hashHex: string; saltHex: string }> {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.subtle) {
    throw new Error('Web Crypto API is unavailable');
  }

  const saltBytes = existingSaltHex
    ? hexToBytes(existingSaltHex)
    : cryptoApi.getRandomValues(new Uint8Array(16));
  const saltHex = existingSaltHex || bytesToHex(saltBytes);

  const encoder = new TextEncoder();
  const keyMaterial = await cryptoApi.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const derivedBits = await cryptoApi.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  const hashHex = bytesToHex(new Uint8Array(derivedBits));
  return { hashHex, saltHex };
}

export async function verifyPassword(
  password: string,
  saltHex: string,
  expectedHashHex: string
): Promise<boolean> {
  if (!password || !saltHex || !expectedHashHex) return false;
  const { hashHex } = await hashPassword(password, saltHex);
  return timingSafeEqualHex(hashHex, expectedHashHex);
}

export interface SetupValidationInput {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export function validateSetupInput(input: SetupValidationInput): { valid: boolean; error?: string } {
  if (!input.name.trim()) {
    return { valid: false, error: 'Please enter your full name.' };
  }
  if (!input.email.trim()) {
    return { valid: false, error: 'Please enter an email address or username.' };
  }
  if (input.password.length < 6) {
    return { valid: false, error: 'Password must be at least 6 characters long.' };
  }
  if (input.password !== input.confirmPassword) {
    return { valid: false, error: 'Passwords do not match.' };
  }
  return { valid: true };
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}

export function validatePasswordChangeInput(
  input: ChangePasswordInput
): { valid: boolean; error?: string } {
  if (!input.currentPassword) {
    return { valid: false, error: 'Please enter your current password.' };
  }
  if (input.newPassword.length < 6) {
    return { valid: false, error: 'New password must be at least 6 characters long.' };
  }
  if (input.newPassword !== input.confirmNewPassword) {
    return { valid: false, error: 'New passwords do not match.' };
  }
  if (input.currentPassword === input.newPassword) {
    return { valid: false, error: 'New password must be different from your current password.' };
  }
  return { valid: true };
}

export function getAdminAccount(storage: StorageLike = getDefaultStorage()): AdminAccount | null {
  const raw = storage.getItem(ADMIN_ACCOUNT_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AdminAccount;
    if (!parsed || !parsed.passwordHash || !parsed.salt || !parsed.email) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasAdminAccount(storage: StorageLike = getDefaultStorage()): boolean {
  return getAdminAccount(storage) !== null;
}

export async function setupAdminAccount(
  input: { name: string; email: string; password: string },
  storage: StorageLike = getDefaultStorage()
): Promise<AdminAccount> {
  const { hashHex, saltHex } = await hashPassword(input.password);
  const account: AdminAccount = {
    name: input.name.trim(),
    email: input.email.trim(),
    passwordHash: hashHex,
    salt: saltHex,
    createdAt: new Date().toISOString(),
  };
  storage.setItem(ADMIN_ACCOUNT_KEY, JSON.stringify(account));
  return account;
}

export async function authenticateAdmin(
  emailOrUsername: string,
  password: string,
  rememberMe: boolean,
  storage: StorageLike = getDefaultStorage()
): Promise<{ success: boolean; account?: AdminAccount; error?: string }> {
  const account = getAdminAccount(storage);
  if (!account) {
    return { success: false, error: 'No admin account configured. Please set up an account.' };
  }

  const normalizedInput = emailOrUsername.trim().toLowerCase();
  const normalizedStored = account.email.trim().toLowerCase();

  if (!normalizedInput) {
    return { success: false, error: 'Please enter your email or username.' };
  }
  if (!password) {
    return { success: false, error: 'Please enter your password.' };
  }

  if (normalizedInput !== normalizedStored) {
    return { success: false, error: 'Invalid email/username or password.' };
  }

  const isPasswordValid = await verifyPassword(password, account.salt, account.passwordHash);
  if (!isPasswordValid) {
    return { success: false, error: 'Invalid email/username or password.' };
  }

  if (rememberMe) {
    storage.setItem(
      ADMIN_SESSION_KEY,
      JSON.stringify({ remembered: true, email: account.email, unlockedAt: new Date().toISOString() })
    );
  } else {
    storage.removeItem(ADMIN_SESSION_KEY);
  }

  return { success: true, account };
}

export async function changeAdminPassword(
  currentPassword: string,
  newPassword: string,
  storage: StorageLike = getDefaultStorage()
): Promise<{ success: boolean; account?: AdminAccount; error?: string }> {
  const account = getAdminAccount(storage);
  if (!account) {
    return { success: false, error: 'Admin account not found.' };
  }

  const matchesCurrent = await verifyPassword(currentPassword, account.salt, account.passwordHash);
  if (!matchesCurrent) {
    return { success: false, error: 'Current password is incorrect.' };
  }

  const { hashHex, saltHex } = await hashPassword(newPassword);
  const updated: AdminAccount = {
    ...account,
    passwordHash: hashHex,
    salt: saltHex,
  };
  storage.setItem(ADMIN_ACCOUNT_KEY, JSON.stringify(updated));
  return { success: true, account: updated };
}

export function isSessionRemembered(storage: StorageLike = getDefaultStorage()): boolean {
  const account = getAdminAccount(storage);
  if (!account) return false;
  const raw = storage.getItem(ADMIN_SESSION_KEY);
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw);
    return Boolean(parsed?.remembered && parsed?.email?.toLowerCase() === account.email.toLowerCase());
  } catch {
    return false;
  }
}

export function clearAdminSession(storage: StorageLike = getDefaultStorage()): void {
  storage.removeItem(ADMIN_SESSION_KEY);
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
