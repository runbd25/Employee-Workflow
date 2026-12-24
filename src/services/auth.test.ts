import test from 'node:test';
import assert from 'node:assert/strict';
import {
  StorageLike,
  ADMIN_SESSION_KEY,
  FIXED_ADMIN_USERNAME,
  FIXED_ADMIN_PASSWORD,
  FIXED_OPERATOR_USERNAME,
  FIXED_OPERATOR_PASSWORD,
  FIXED_SALARY_MANAGER_USERNAME,
  FIXED_SALARY_MANAGER_PASSWORD,
  authenticateAdmin,
  authenticateUser,
  getActiveSession,
  isSessionRemembered,
  clearAdminSession,
  getAdminAccount,
  getOperatorAccount,
  getSalaryManagerAccount,
  getInitials,
  DEFAULT_PUBLIC_PORTAL_ORIGIN,
  normalizePublicPortalOrigin,
  slugifyEmployeeName,
  computeEmployeeAccessCode,
  buildEmployeeCheckInPath,
  buildEmployeeCheckInUrl,
  buildSharedCheckInPortalUrl,
  verifyEmployeeSelfAccess,
  authenticateEmployeeSelf,
  authenticateEmployeeSelfByLink,
} from './auth';
import { Employee } from '../types';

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
  assert.equal(getActiveSession(storage)?.role, 'admin');

  clearAdminSession(storage);
  assert.equal(isSessionRemembered(storage), false);
  assert.equal(getActiveSession(storage), null);
});

test('authenticateUser supports attendance_operator credentials and isolates roles', () => {
  const storage = new MemoryStorage();
  assert.equal(FIXED_OPERATOR_USERNAME, 'attendance@runbd');
  assert.equal(FIXED_OPERATOR_PASSWORD, 'Att@#26BD');
  assert.equal(getOperatorAccount().role, 'attendance_operator');

  // Admin cannot authenticate with operator password, and vice-versa
  assert.equal(authenticateUser('attendance@runbd', FIXED_ADMIN_PASSWORD, storage).success, false);
  assert.equal(authenticateUser('admin@runbd', FIXED_OPERATOR_PASSWORD, storage).success, false);
  assert.equal(authenticateUser('attendance@runbd', 'att@#26bd', storage).success, false);

  // Valid operator login persists attendance_operator role
  const opLogin = authenticateUser('  Attendance@RunBD ', FIXED_OPERATOR_PASSWORD, storage);
  assert.equal(opLogin.success, true);
  assert.equal(opLogin.role, 'attendance_operator');
  assert.equal(opLogin.account?.email, FIXED_OPERATOR_USERNAME);

  const active = getActiveSession(storage);
  assert.equal(active?.authenticated, true);
  assert.equal(active?.role, 'attendance_operator');
  assert.equal(active?.account.email, FIXED_OPERATOR_USERNAME);

  // Backward compatibility: legacy admin session without explicit role still resolves as admin
  storage.setItem(
    ADMIN_SESSION_KEY,
    JSON.stringify({ authenticated: true, remembered: true, email: FIXED_ADMIN_USERNAME })
  );
  assert.equal(getActiveSession(storage)?.role, 'admin');

  // Unknown email or mismatched role is rejected
  storage.setItem(
    ADMIN_SESSION_KEY,
    JSON.stringify({ authenticated: true, email: 'unknown@runbd', role: 'attendance_operator' })
  );
  assert.equal(getActiveSession(storage), null);
});

test('authenticateUser supports salary_manager credentials and isolates roles', () => {
  const storage = new MemoryStorage();
  assert.equal(FIXED_SALARY_MANAGER_USERNAME, 'salary@runbd');
  assert.equal(FIXED_SALARY_MANAGER_PASSWORD, 'Sal@#26BD');
  assert.equal(getSalaryManagerAccount().role, 'salary_manager');

  // Cannot cross-authenticate with admin or attendance operator passwords
  assert.equal(authenticateUser('salary@runbd', FIXED_ADMIN_PASSWORD, storage).success, false);
  assert.equal(authenticateUser('salary@runbd', FIXED_OPERATOR_PASSWORD, storage).success, false);
  assert.equal(authenticateUser('admin@runbd', FIXED_SALARY_MANAGER_PASSWORD, storage).success, false);
  assert.equal(authenticateUser('salary@runbd', 'sal@#26bd', storage).success, false);

  // Valid login persists salary_manager role
  const salLogin = authenticateUser('  Salary@RunBD ', FIXED_SALARY_MANAGER_PASSWORD, storage);
  assert.equal(salLogin.success, true);
  assert.equal(salLogin.role, 'salary_manager');
  assert.equal(salLogin.account?.email, FIXED_SALARY_MANAGER_USERNAME);

  const active = getActiveSession(storage);
  assert.equal(active?.authenticated, true);
  assert.equal(active?.role, 'salary_manager');
  assert.equal(active?.account.email, FIXED_SALARY_MANAGER_USERNAME);

  // Mismatched email/role session is rejected
  storage.setItem(
    ADMIN_SESSION_KEY,
    JSON.stringify({ authenticated: true, email: FIXED_OPERATOR_USERNAME, role: 'salary_manager' })
  );
  assert.equal(getActiveSession(storage), null);
});

test('getInitials generates clean avatar initials', () => {
  assert.equal(getInitials('RunBD Admin'), 'RA');
  assert.equal(getInitials('Sarah Jenkins'), 'SJ');
  assert.equal(getInitials('Admin'), 'AD');
  assert.equal(getInitials(''), 'AD');
});

test('employee self check-in PINs, staff.runbd.org links, phone login, and session isolation work deterministically', () => {
  const storage = new MemoryStorage();
  const team: Employee[] = [
    {
      id: 'emp-101',
      name: 'Sumiya Akter Mim',
      role: 'Data Center',
      department: 'Data Collect',
      email: 'sumiyamim538@gmail.com',
      phone: '+8801732538148',
      hiredDate: '2026-12-05',
      salary: 7000,
      address: 'Dhaka',
      status: 'Active',
      avatarUrl: '',
    },
    {
      id: 'emp-102',
      name: 'Farhan',
      role: 'Data Collect',
      department: 'Data Collect',
      email: 'talhafarhan098@gmail.com',
      phone: '+8801614881966',
      hiredDate: '2026-11-28',
      salary: 7000,
      address: 'Dhaka',
      status: 'Inactive',
      avatarUrl: '',
    },
  ];

  assert.equal(DEFAULT_PUBLIC_PORTAL_ORIGIN, 'https://staff.runbd.org');
  assert.equal(normalizePublicPortalOrigin(''), 'https://staff.runbd.org');
  assert.equal(normalizePublicPortalOrigin('staff.runbd.org/'), 'https://staff.runbd.org');
  assert.equal(slugifyEmployeeName('Sumiya Akter Mim'), 'sumiya-akter-mim');

  const pin1 = computeEmployeeAccessCode('emp-101');
  const pin2 = computeEmployeeAccessCode('emp-102');
  assert.match(pin1, /^\d{6}$/);
  assert.match(pin2, /^\d{6}$/);
  assert.notEqual(pin1, pin2);
  assert.equal(computeEmployeeAccessCode('emp-101'), pin1);

  assert.equal(
    buildEmployeeCheckInPath('emp-101', 'Sumiya Akter Mim'),
    `/checkin/sumiya-akter-mim?pin=${pin1}`
  );
  assert.equal(
    buildEmployeeCheckInUrl('emp-101', undefined, 'Sumiya Akter Mim'),
    `https://staff.runbd.org/checkin/sumiya-akter-mim?pin=${pin1}`
  );
  assert.equal(
    buildSharedCheckInPortalUrl(),
    'https://staff.runbd.org/checkin'
  );

  // Inactive employee is rejected
  const inactiveCheck = verifyEmployeeSelfAccess('emp-102', pin2, team);
  assert.equal(inactiveCheck.valid, false);

  // Wrong PIN is rejected
  const wrongCode = verifyEmployeeSelfAccess('sumiya-akter-mim', '000000', team);
  assert.equal(wrongCode.valid, false);

  // Valid slug + PIN link login persists employee_self role with employeeId
  const linkAuth = authenticateEmployeeSelfByLink('sumiya-akter-mim', pin1, team, storage);
  assert.equal(linkAuth.success, true);
  assert.equal(linkAuth.role, 'employee_self');
  assert.equal(linkAuth.account?.employeeId, 'emp-101');

  const activeSession = getActiveSession(storage);
  assert.equal(activeSession?.role, 'employee_self');
  assert.equal(activeSession?.employeeId, 'emp-101');

  // authenticateUser supports employee phone number (with or without +88) + 6-digit PIN
  clearAdminSession(storage);
  const phoneAuth = authenticateUser('01732538148', pin1, storage, team);
  assert.equal(phoneAuth.success, true);
  assert.equal(phoneAuth.role, 'employee_self');
  assert.equal(phoneAuth.employee?.id, 'emp-101');

  // authenticateUser supports employee email + 6-digit PIN
  clearAdminSession(storage);
  const userAuth = authenticateUser('sumiyamim538@gmail.com', pin1, storage, team);
  assert.equal(userAuth.success, true);
  assert.equal(userAuth.role, 'employee_self');
  assert.equal(userAuth.employee?.id, 'emp-101');

  // Direct authenticateEmployeeSelf rejects inactive employee
  const inactiveSelfAuth = authenticateEmployeeSelf('emp-102', pin2, team, storage);
  assert.equal(inactiveSelfAuth.success, false);
});
