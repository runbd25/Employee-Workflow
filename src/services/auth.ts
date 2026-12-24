import { AdminAccount, Employee, UserRole } from '../types';

export const ADMIN_ACCOUNT_KEY = 'workforce_admin_account_v1';
export const ADMIN_SESSION_KEY = 'workforce_admin_session_v1';

export const FIXED_ADMIN_USERNAME = 'admin@runbd';
export const FIXED_ADMIN_PASSWORD = 'Run@#26BD';

export const FIXED_OPERATOR_USERNAME = 'attendance@runbd';
export const FIXED_OPERATOR_PASSWORD = 'Att@#26BD';

export const FIXED_SALARY_MANAGER_USERNAME = 'salary@runbd';
export const FIXED_SALARY_MANAGER_PASSWORD = 'Sal@#26BD';

export const FIXED_ADMIN_ACCOUNT: AdminAccount = {
  name: 'RunBD Admin',
  email: FIXED_ADMIN_USERNAME,
  passwordHash: '',
  salt: '',
  createdAt: '2026-01-01T00:00:00.000Z',
  role: 'admin',
};

export const FIXED_OPERATOR_ACCOUNT: AdminAccount = {
  name: 'Attendance Officer',
  email: FIXED_OPERATOR_USERNAME,
  passwordHash: '',
  salt: '',
  createdAt: '2026-01-01T00:00:00.000Z',
  role: 'attendance_operator',
};

export const FIXED_SALARY_MANAGER_ACCOUNT: AdminAccount = {
  name: 'Salary Manager',
  email: FIXED_SALARY_MANAGER_USERNAME,
  passwordHash: '',
  salt: '',
  createdAt: '2026-01-01T00:00:00.000Z',
  role: 'salary_manager',
};

export interface AuthSessionState {
  authenticated: boolean;
  role: UserRole;
  account: AdminAccount;
  employeeId?: string;
}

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

export function getOperatorAccount(): AdminAccount {
  return FIXED_OPERATOR_ACCOUNT;
}

export function getSalaryManagerAccount(): AdminAccount {
  return FIXED_SALARY_MANAGER_ACCOUNT;
}

export const DEFAULT_PUBLIC_PORTAL_ORIGIN = 'https://staff.runbd.org';

const ACCESS_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function fnv1a32(input: string, seed: number): number {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function constantTimeStringEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function normalizePublicPortalOrigin(rawOrigin?: string): string {
  const trimmed = (rawOrigin || '').trim();
  if (!trimmed) return DEFAULT_PUBLIC_PORTAL_ORIGIN;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
  } catch {
    return DEFAULT_PUBLIC_PORTAL_ORIGIN;
  }
  return DEFAULT_PUBLIC_PORTAL_ORIGIN;
}

export function slugifyEmployeeName(name: string): string {
  const slug = (name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'staff';
}

function computeLegacyEmployeeAccessCode(employeeId: string): string {
  const cleanId = (employeeId || '').trim();
  if (!cleanId) return '';
  const h1 = fnv1a32(`runbd_self_v1_a:${cleanId}`, 0x811c9dc5);
  const h2 = fnv1a32(`runbd_self_v1_b:${cleanId}`, 0x9e3779b1);
  let code = '';
  let v1 = h1;
  let v2 = h2;
  for (let i = 0; i < 4; i += 1) {
    code += ACCESS_CODE_ALPHABET[v1 % ACCESS_CODE_ALPHABET.length];
    v1 = Math.floor(v1 / ACCESS_CODE_ALPHABET.length);
  }
  for (let i = 0; i < 4; i += 1) {
    code += ACCESS_CODE_ALPHABET[v2 % ACCESS_CODE_ALPHABET.length];
    v2 = Math.floor(v2 / ACCESS_CODE_ALPHABET.length);
  }
  return code;
}

/**
 * Generates a deterministic, easy-to-type 6-digit personal PIN for each employee.
 */
export function computeEmployeeAccessCode(employeeId: string): string {
  const cleanId = (employeeId || '').trim();
  if (!cleanId) return '';
  const hash = fnv1a32(`runbd_pin_v2:${cleanId}`, 0x811c9dc5);
  const pinNum = 100000 + (hash % 900000);
  return String(pinNum);
}

function matchesEmployeeAccessCode(employeeId: string, providedCode: string): boolean {
  const normalized = (providedCode || '').trim().toUpperCase();
  if (!normalized) return false;
  const expectedPin = computeEmployeeAccessCode(employeeId);
  const legacyCode = computeLegacyEmployeeAccessCode(employeeId);
  return (
    constantTimeStringEqual(normalized, expectedPin) ||
    constantTimeStringEqual(normalized, legacyCode)
  );
}

export function buildEmployeeCheckInPath(employeeId: string, employeeName?: string): string {
  const cleanId = (employeeId || '').trim();
  const pin = computeEmployeeAccessCode(cleanId);
  const pathSegment = employeeName?.trim()
    ? encodeURIComponent(slugifyEmployeeName(employeeName))
    : encodeURIComponent(cleanId);
  return `/checkin/${pathSegment}?pin=${encodeURIComponent(pin)}`;
}

export function buildEmployeeCheckInUrl(
  employeeId: string,
  origin?: string,
  employeeName?: string
): string {
  const baseOrigin = normalizePublicPortalOrigin(origin);
  const path = buildEmployeeCheckInPath(employeeId, employeeName);
  return `${baseOrigin}${path}`;
}

export function buildSharedCheckInPortalUrl(origin?: string): string {
  return `${normalizePublicPortalOrigin(origin)}/checkin`;
}

export function buildEmployeeApplyPath(employeeId: string, employeeName?: string): string {
  const cleanId = (employeeId || '').trim();
  const pin = computeEmployeeAccessCode(cleanId);
  const pathSegment = employeeName?.trim()
    ? encodeURIComponent(slugifyEmployeeName(employeeName))
    : encodeURIComponent(cleanId);
  return `/apply/${pathSegment}?pin=${encodeURIComponent(pin)}`;
}

export function buildEmployeeApplyUrl(
  employeeId: string,
  origin?: string,
  employeeName?: string
): string {
  const baseOrigin = normalizePublicPortalOrigin(origin);
  return `${baseOrigin}${buildEmployeeApplyPath(employeeId, employeeName)}`;
}

export function buildSharedApplyPortalUrl(origin?: string): string {
  return `${normalizePublicPortalOrigin(origin)}/apply`;
}

export function verifyEmployeeSelfAccess(
  employeeIdOrSlug: string,
  accessCode: string,
  employees: Employee[]
): { valid: boolean; employee?: Employee; error?: string } {
  const cleanTarget = (employeeIdOrSlug || '').trim();
  const normalizedCode = (accessCode || '').trim().toUpperCase();
  if (!cleanTarget || !normalizedCode) {
    return { valid: false, error: 'Employee check-in link or PIN is incomplete.' };
  }

  const targetLower = cleanTarget.toLowerCase();
  const candidates = employees.filter(
    (emp) =>
      emp.id.trim() === cleanTarget ||
      slugifyEmployeeName(emp.name) === targetLower
  );

  if (candidates.length === 0) {
    return { valid: false, error: 'Employee profile not found.' };
  }

  const matched =
    candidates.find((emp) => matchesEmployeeAccessCode(emp.id, normalizedCode)) || candidates[0];

  if (matched.status === 'Inactive') {
    return {
      valid: false,
      error: 'This employee profile is Inactive. Please contact Admin.',
    };
  }

  if (!matchesEmployeeAccessCode(matched.id, normalizedCode)) {
    return { valid: false, error: 'Invalid employee check-in PIN.' };
  }

  return { valid: true, employee: matched };
}

function buildEmployeeSelfAccount(emp: Employee): AdminAccount {
  return {
    name: emp.name,
    email: emp.email || emp.id,
    passwordHash: '',
    salt: '',
    createdAt: emp.hiredDate || '2026-01-01T00:00:00.000Z',
    role: 'employee_self',
    employeeId: emp.id,
  };
}

function normalizePhoneDigits(phone?: string): string {
  return (phone || '').replace(/\D/g, '');
}

export function authenticateEmployeeSelf(
  identifier: string,
  accessCode: string,
  employees: Employee[],
  storage: StorageLike = getDefaultStorage()
): { success: boolean; account?: AdminAccount; role?: UserRole; employee?: Employee; error?: string } {
  const cleanIdentifier = (identifier || '').trim().toLowerCase();
  const inputDigits = normalizePhoneDigits(identifier);
  const normalizedCode = (accessCode || '').trim().toUpperCase();

  if (!cleanIdentifier || !normalizedCode) {
    return { success: false, error: 'Please enter your Email / Phone and personal PIN.' };
  }

  const candidates = employees.filter((emp) => {
    if (emp.id.trim().toLowerCase() === cleanIdentifier) return true;
    if (emp.email && emp.email.trim().toLowerCase() === cleanIdentifier) return true;
    if (slugifyEmployeeName(emp.name) === cleanIdentifier) return true;
    if (inputDigits.length >= 10) {
      const empDigits = normalizePhoneDigits(emp.phone);
      if (empDigits && (empDigits === inputDigits || empDigits.endsWith(inputDigits) || inputDigits.endsWith(empDigits))) {
        return true;
      }
    }
    return false;
  });

  if (candidates.length === 0) {
    return {
      success: false,
      error: 'Invalid credentials. Please check your Email / Phone and personal PIN.',
    };
  }

  const matched =
    candidates.find((emp) => matchesEmployeeAccessCode(emp.id, normalizedCode)) || candidates[0];

  if (matched.status === 'Inactive') {
    return {
      success: false,
      error: 'Your employee profile is Inactive. Please contact Admin.',
    };
  }

  if (!matchesEmployeeAccessCode(matched.id, normalizedCode)) {
    return {
      success: false,
      error: 'Invalid credentials. Please check your Email / Phone and personal PIN.',
    };
  }

  const account = buildEmployeeSelfAccount(matched);
  storage.setItem(
    ADMIN_SESSION_KEY,
    JSON.stringify({
      authenticated: true,
      remembered: true,
      email: account.email,
      name: matched.name,
      role: 'employee_self',
      employeeId: matched.id,
      unlockedAt: new Date().toISOString(),
    })
  );

  return { success: true, account, role: 'employee_self', employee: matched };
}

export function authenticateEmployeeSelfByLink(
  employeeIdOrSlug: string,
  accessCode: string,
  employees: Employee[],
  storage: StorageLike = getDefaultStorage()
): { success: boolean; account?: AdminAccount; role?: UserRole; employee?: Employee; error?: string } {
  const verification = verifyEmployeeSelfAccess(employeeIdOrSlug, accessCode, employees);
  if (!verification.valid || !verification.employee) {
    return { success: false, error: verification.error || 'Invalid check-in link.' };
  }
  const matched = verification.employee;
  const account = buildEmployeeSelfAccount(matched);
  storage.setItem(
    ADMIN_SESSION_KEY,
    JSON.stringify({
      authenticated: true,
      remembered: true,
      email: account.email,
      name: matched.name,
      role: 'employee_self',
      employeeId: matched.id,
      unlockedAt: new Date().toISOString(),
    })
  );
  return { success: true, account, role: 'employee_self', employee: matched };
}

export function authenticateUser(
  usernameOrEmail: string,
  password: string,
  storage: StorageLike = getDefaultStorage(),
  employees: Employee[] = []
): { success: boolean; account?: AdminAccount; role?: UserRole; employee?: Employee; error?: string } {
  const normalizedInput = (usernameOrEmail || '').trim().toLowerCase();

  if (!normalizedInput) {
    return { success: false, error: 'Please enter your username or email.' };
  }
  if (!password) {
    return { success: false, error: 'Please enter your password or access code.' };
  }

  let matchedAccount: AdminAccount | null = null;
  let matchedRole: UserRole | null = null;

  if (
    normalizedInput === FIXED_ADMIN_USERNAME.toLowerCase() &&
    password === FIXED_ADMIN_PASSWORD
  ) {
    matchedAccount = FIXED_ADMIN_ACCOUNT;
    matchedRole = 'admin';
  } else if (
    normalizedInput === FIXED_OPERATOR_USERNAME.toLowerCase() &&
    password === FIXED_OPERATOR_PASSWORD
  ) {
    matchedAccount = FIXED_OPERATOR_ACCOUNT;
    matchedRole = 'attendance_operator';
  } else if (
    normalizedInput === FIXED_SALARY_MANAGER_USERNAME.toLowerCase() &&
    password === FIXED_SALARY_MANAGER_PASSWORD
  ) {
    matchedAccount = FIXED_SALARY_MANAGER_ACCOUNT;
    matchedRole = 'salary_manager';
  }

  if (matchedAccount && matchedRole) {
    storage.setItem(
      ADMIN_SESSION_KEY,
      JSON.stringify({
        authenticated: true,
        remembered: true,
        email: matchedAccount.email,
        role: matchedRole,
        unlockedAt: new Date().toISOString(),
      })
    );
    return { success: true, account: matchedAccount, role: matchedRole };
  }

  if (employees.length > 0) {
    const empAuth = authenticateEmployeeSelf(usernameOrEmail, password, employees, storage);
    if (empAuth.success) {
      return empAuth;
    }
  }

  return {
    success: false,
    error: 'Invalid username or password. Please check your credentials and try again.',
  };
}

export function authenticateAdmin(
  usernameOrEmail: string,
  password: string,
  storage: StorageLike = getDefaultStorage()
): { success: boolean; account?: AdminAccount; error?: string } {
  const normalizedInput = (usernameOrEmail || '').trim().toLowerCase();
  const normalizedExpected = FIXED_ADMIN_USERNAME.toLowerCase();

  if (!normalizedInput) {
    return { success: false, error: 'Please enter your username or email.' };
  }
  if (!password) {
    return { success: false, error: 'Please enter your password.' };
  }

  if (normalizedInput !== normalizedExpected || password !== FIXED_ADMIN_PASSWORD) {
    return {
      success: false,
      error: 'Invalid username or password. Please check your credentials and try again.',
    };
  }

  return authenticateUser(usernameOrEmail, password, storage);
}

export function getActiveSession(
  storage: StorageLike = getDefaultStorage()
): AuthSessionState | null {
  const raw = storage.getItem(ADMIN_SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as {
      authenticated?: boolean;
      remembered?: boolean;
      email?: string;
      name?: string;
      role?: UserRole;
      employeeId?: string;
    };

    if (!(parsed?.authenticated || parsed?.remembered)) {
      return null;
    }

    const email = (parsed?.email || '').toLowerCase();
    if (email === FIXED_ADMIN_USERNAME.toLowerCase()) {
      return {
        authenticated: true,
        role: 'admin',
        account: FIXED_ADMIN_ACCOUNT,
      };
    }

    if (
      email === FIXED_OPERATOR_USERNAME.toLowerCase() &&
      parsed?.role === 'attendance_operator'
    ) {
      return {
        authenticated: true,
        role: 'attendance_operator',
        account: FIXED_OPERATOR_ACCOUNT,
      };
    }

    if (
      email === FIXED_SALARY_MANAGER_USERNAME.toLowerCase() &&
      parsed?.role === 'salary_manager'
    ) {
      return {
        authenticated: true,
        role: 'salary_manager',
        account: FIXED_SALARY_MANAGER_ACCOUNT,
      };
    }

    if (
      parsed?.role === 'employee_self' &&
      typeof parsed?.employeeId === 'string' &&
      parsed.employeeId.trim().length > 0
    ) {
      const empId = parsed.employeeId.trim();
      return {
        authenticated: true,
        role: 'employee_self',
        employeeId: empId,
        account: {
          name: parsed.name?.trim() || 'Employee',
          email: parsed.email?.trim() || empId,
          passwordHash: '',
          salt: '',
          createdAt: '2026-01-01T00:00:00.000Z',
          role: 'employee_self',
          employeeId: empId,
        },
      };
    }

    return null;
  } catch {
    return null;
  }
}

export function isSessionRemembered(storage: StorageLike = getDefaultStorage()): boolean {
  return getActiveSession(storage) !== null;
}

export function clearAdminSession(storage: StorageLike = getDefaultStorage()): void {
  storage.removeItem(ADMIN_SESSION_KEY);
}

export function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
