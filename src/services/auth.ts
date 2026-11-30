import { AdminAccount } from '../types';

export const ADMIN_ACCOUNT_KEY = 'workforce_admin_account_v1';
export const ADMIN_SESSION_KEY = 'workforce_admin_session_v1';

export const FIXED_ADMIN_USERNAME = 'admin@runbd';
export const FIXED_ADMIN_PASSWORD = 'Run@#26BD';

export const FIXED_ADMIN_ACCOUNT: AdminAccount = {
  name: 'RunBD Admin',
  email: FIXED_ADMIN_USERNAME,
  passwordHash: '',
  salt: '',
  createdAt: '2026-01-01T00:00:00.000Z',
};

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

export function getAdminAccount(): AdminAccount {
  return FIXED_ADMIN_ACCOUNT;
}

export function authenticateAdmin(
  usernameOrEmail: string,
  password: string,
  storage: StorageLike = getDefaultStorage()
): { success: boolean; account?: AdminAccount; error?: string } {
  const normalizedInput = usernameOrEmail.trim().toLowerCase();
  const normalizedExpected = FIXED_ADMIN_USERNAME.toLowerCase();

  if (!normalizedInput) {
    return { success: false, error: 'Please enter your username or email.' };
  }
  if (!password) {
    return { success: false, error: 'Please enter your password.' };
  }

  // Username is matched cleanly (trimmed, case-insensitive) and password is strictly case-sensitive
  if (normalizedInput !== normalizedExpected || password !== FIXED_ADMIN_PASSWORD) {
    return {
      success: false,
      error: 'Invalid username or password. Please check your credentials and try again.',
    };
  }

  storage.setItem(
    ADMIN_SESSION_KEY,
    JSON.stringify({
      authenticated: true,
      remembered: true,
      email: FIXED_ADMIN_USERNAME,
      unlockedAt: new Date().toISOString(),
    })
  );

  return { success: true, account: FIXED_ADMIN_ACCOUNT };
}

export function isSessionRemembered(storage: StorageLike = getDefaultStorage()): boolean {
  const raw = storage.getItem(ADMIN_SESSION_KEY);
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw) as {
      authenticated?: boolean;
      remembered?: boolean;
      email?: string;
    };
    return Boolean(
      (parsed?.authenticated || parsed?.remembered) &&
        parsed?.email?.toLowerCase() === FIXED_ADMIN_USERNAME.toLowerCase()
    );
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
