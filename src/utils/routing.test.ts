import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRoutePath,
  parsePathname,
  getRouteTitle,
  TAB_ROUTE_PATHS,
  OPERATOR_PORTAL_PATH,
  SALARY_PORTAL_PATH,
  EMPLOYEE_SELF_PORTAL_PATH,
  isOperatorPortalPathname,
  isSalaryPortalPathname,
  isEmployeeSelfPortalPathname,
  isSalaryReceiptPathname,
  parseSalaryReceiptPath,
  isOfferLetterPathname,
  parseOfferLetterPath,
  parseEmployeeSelfSlug,
  resolveCanonicalPathForRole,
} from './routing.ts';

test('TAB_ROUTE_PATHS and buildRoutePath generate clean individual URLs for every workspace view', () => {
  assert.equal(buildRoutePath('dashboard'), '/dashboard');
  assert.equal(buildRoutePath('attendance'), '/daily-attendance');
  assert.equal(buildRoutePath('applications'), '/applications');
  assert.equal(buildRoutePath('employee-sheets'), '/employee-sheets');
  assert.equal(
    buildRoutePath('employee-sheets', { employeeId: 'emp-101' }),
    '/employee-sheets/emp-101'
  );
  assert.equal(buildRoutePath('salary'), '/salary');
  assert.equal(buildRoutePath('salary', { employeeId: 'emp-101' }), '/salary/emp-101');
  assert.equal(buildRoutePath('employees'), '/employee-list');
  assert.equal(buildRoutePath('analytics'), '/analytics');
  assert.equal(buildRoutePath('settings'), '/settings');
  assert.equal(Object.keys(TAB_ROUTE_PATHS).length, 8);
});

test('parsePathname resolves canonical URLs, aliases, trailing slashes, and employee sheet IDs', () => {
  assert.deepEqual(parsePathname('/'), {
    tab: 'dashboard',
    isLoginPath: false,
    needsCanonicalReplace: true,
  });

  assert.deepEqual(parsePathname('/dashboard'), {
    tab: 'dashboard',
    isLoginPath: false,
    needsCanonicalReplace: false,
  });

  assert.deepEqual(parsePathname('/daily-attendance/'), {
    tab: 'attendance',
    isLoginPath: false,
    needsCanonicalReplace: false,
  });

  assert.deepEqual(parsePathname('/attendance'), {
    tab: 'attendance',
    isLoginPath: false,
    needsCanonicalReplace: true,
  });

  assert.deepEqual(parsePathname('/employee-list'), {
    tab: 'employees',
    isLoginPath: false,
    needsCanonicalReplace: false,
  });

  assert.deepEqual(parsePathname('/employees'), {
    tab: 'employees',
    isLoginPath: false,
    needsCanonicalReplace: true,
  });

  assert.deepEqual(parsePathname('/employee-sheets/emp%20102'), {
    tab: 'employee-sheets',
    employeeId: 'emp 102',
    isLoginPath: false,
    needsCanonicalReplace: false,
  });

  assert.deepEqual(parsePathname('/salary'), {
    tab: 'salary',
    isLoginPath: false,
    needsCanonicalReplace: false,
  });

  assert.deepEqual(parsePathname('/payroll'), {
    tab: 'salary',
    isLoginPath: false,
    needsCanonicalReplace: true,
  });

  assert.deepEqual(parsePathname('/salary/emp%20102'), {
    tab: 'salary',
    employeeId: 'emp 102',
    isLoginPath: false,
    needsCanonicalReplace: false,
  });

  assert.deepEqual(parsePathname('/analytics-reports'), {
    tab: 'analytics',
    isLoginPath: false,
    needsCanonicalReplace: true,
  });

  assert.deepEqual(parsePathname('/settings'), {
    tab: 'settings',
    isLoginPath: false,
    needsCanonicalReplace: false,
  });

  assert.deepEqual(parsePathname('/login'), {
    tab: 'dashboard',
    isLoginPath: true,
    needsCanonicalReplace: false,
  });

  assert.deepEqual(parsePathname('/unknown-section'), {
    tab: 'dashboard',
    isLoginPath: false,
    needsCanonicalReplace: true,
  });
});

test('getRouteTitle formats page titles cleanly for login and authenticated routes', () => {
  assert.equal(getRouteTitle('dashboard', 'RunBD', false), 'Workspace Login · RunBD');
  assert.equal(getRouteTitle('attendance', 'RunBD', true), 'Daily Attendance · RunBD');
  assert.equal(getRouteTitle('employees', 'RunBD', true), 'Employee List · RunBD');
  assert.equal(
    getRouteTitle('attendance', 'RunBD', true, 'attendance_operator'),
    'Daily Attendance Portal · RunBD'
  );
  assert.equal(
    getRouteTitle('salary', 'RunBD', true, 'salary_manager'),
    'Salary & Payouts Portal · RunBD'
  );
  assert.equal(
    getRouteTitle('attendance', 'RunBD', true, 'employee_self'),
    'My Attendance Portal · RunBD'
  );
});

test('resolveCanonicalPathForRole strictly locks attendance_operator and employee_self to their portals', () => {
  assert.equal(OPERATOR_PORTAL_PATH, '/attendance-portal');
  assert.equal(EMPLOYEE_SELF_PORTAL_PATH, '/checkin');
  assert.equal(isOperatorPortalPathname('/attendance-portal/'), true);
  assert.equal(isOperatorPortalPathname('/dashboard'), false);
  assert.equal(isEmployeeSelfPortalPathname('/checkin/'), true);
  assert.equal(isEmployeeSelfPortalPathname('/checkin/sumiya-akter-mim'), true);
  assert.equal(isEmployeeSelfPortalPathname('/apply'), true);
  assert.equal(isEmployeeSelfPortalPathname('/apply/shanaz'), true);
  assert.equal(isEmployeeSelfPortalPathname('/my-attendance/'), true);
  assert.equal(isEmployeeSelfPortalPathname('/dashboard'), false);
  assert.equal(parseEmployeeSelfSlug('/checkin/sumiya-akter-mim'), 'sumiya-akter-mim');
  assert.equal(parseEmployeeSelfSlug('/apply/shanaz'), 'shanaz');
  assert.equal(parseEmployeeSelfSlug('/checkin'), null);
  assert.equal(parseEmployeeSelfSlug('/apply'), null);

  // Unauthenticated always routes to /login
  assert.deepEqual(resolveCanonicalPathForRole('/dashboard', false, 'attendance_operator'), {
    path: '/login',
    tab: 'dashboard',
    isOperatorPortal: false,
    isEmployeeSelfPortal: false,
    needsReplace: true,
  });

  // Operator trying to visit any admin URL is strictly forced to /attendance-portal
  for (const adminPath of [
    '/',
    '/login',
    '/dashboard',
    '/employee-list',
    '/employee-sheets/emp-1',
    '/salary',
    '/salary/emp-1',
    '/analytics',
    '/settings',
    '/daily-attendance',
    '/checkin',
    '/my-attendance',
  ]) {
    const resolved = resolveCanonicalPathForRole(adminPath, true, 'attendance_operator');
    assert.equal(resolved.path, '/attendance-portal');
    assert.equal(resolved.isOperatorPortal, true);
    assert.equal(resolved.isEmployeeSelfPortal, false);
    assert.equal(resolved.needsReplace, true);
  }

  // Operator on /attendance-portal stays cleanly without replace
  assert.equal(
    resolveCanonicalPathForRole('/attendance-portal', true, 'attendance_operator').needsReplace,
    false
  );

  // Employee self role trying to visit any other URL is forced to /checkin
  for (const blockedPath of ['/', '/login', '/dashboard', '/employee-list', '/salary', '/attendance-portal', '/my-attendance']) {
    const resolved = resolveCanonicalPathForRole(blockedPath, true, 'employee_self');
    assert.equal(resolved.path, '/checkin');
    assert.equal(resolved.isEmployeeSelfPortal, true);
    assert.equal(resolved.isOperatorPortal, false);
    assert.equal(resolved.needsReplace, true);
  }

  assert.equal(
    resolveCanonicalPathForRole('/checkin', true, 'employee_self').needsReplace,
    false
  );

  // Admin visiting /attendance-portal, /checkin, /my-attendance, or /login redirects to /dashboard
  assert.deepEqual(resolveCanonicalPathForRole('/attendance-portal', true, 'admin'), {
    path: '/dashboard',
    tab: 'dashboard',
    isOperatorPortal: false,
    isEmployeeSelfPortal: false,
    needsReplace: true,
  });

  assert.deepEqual(resolveCanonicalPathForRole('/checkin', true, 'admin'), {
    path: '/dashboard',
    tab: 'dashboard',
    isOperatorPortal: false,
    isEmployeeSelfPortal: false,
    needsReplace: true,
  });

  assert.deepEqual(resolveCanonicalPathForRole('/my-attendance', true, 'admin'), {
    path: '/dashboard',
    tab: 'dashboard',
    isOperatorPortal: false,
    isEmployeeSelfPortal: false,
    needsReplace: true,
  });

  // Admin visiting normal admin paths preserves them
  assert.deepEqual(resolveCanonicalPathForRole('/employee-list', true, 'admin'), {
    path: '/employee-list',
    tab: 'employees',
    employeeId: undefined,
    isOperatorPortal: false,
    isEmployeeSelfPortal: false,
    needsReplace: false,
  });

  // Salary manager is strictly locked to /salary-portal
  assert.equal(SALARY_PORTAL_PATH, '/salary-portal');
  assert.equal(isSalaryPortalPathname('/salary-portal/'), true);
  assert.equal(isSalaryPortalPathname('/salary'), false);
  for (const blockedPath of [
    '/',
    '/login',
    '/dashboard',
    '/daily-attendance',
    '/applications',
    '/employee-sheets',
    '/employee-list',
    '/analytics',
    '/settings',
    '/attendance-portal',
    '/checkin',
    '/salary',
  ]) {
    const resolved = resolveCanonicalPathForRole(blockedPath, true, 'salary_manager');
    assert.equal(resolved.path, '/salary-portal');
    assert.equal(resolved.tab, 'salary');
    assert.equal(resolved.isOperatorPortal, false);
    assert.equal(resolved.isEmployeeSelfPortal, false);
    assert.equal(resolved.needsReplace, true);
  }
  assert.equal(
    resolveCanonicalPathForRole('/salary-portal', true, 'salary_manager').needsReplace,
    false
  );
  assert.equal(
    resolveCanonicalPathForRole('/salary-portal', true, 'admin').path,
    '/dashboard'
  );
});

test('salary receipt public route helpers parse short /r/ and legacy /receipt/ links cleanly', () => {
  assert.equal(isSalaryReceiptPathname('/r/pay-123'), true);
  assert.equal(isSalaryReceiptPathname('/r/s/emp-101/2026-12'), true);
  assert.equal(isSalaryReceiptPathname('/receipt/pay-123'), true);
  assert.equal(isSalaryReceiptPathname('/receipt/statement/emp-101'), true);
  assert.equal(isSalaryReceiptPathname('/salary'), false);

  assert.deepEqual(parseSalaryReceiptPath('/r/pay-1797859464033-v02q2'), {
    kind: 'payment',
    targetId: 'pay-1797859464033-v02q2',
  });
  assert.deepEqual(parseSalaryReceiptPath('/r/s/emp%20101/2026-12'), {
    kind: 'statement',
    targetId: 'emp 101',
    salaryMonth: '2026-12',
  });
  assert.deepEqual(parseSalaryReceiptPath('/receipt/pay-123'), {
    kind: 'payment',
    targetId: 'pay-123',
  });
  assert.deepEqual(parseSalaryReceiptPath('/receipt/statement/emp%20101'), {
    kind: 'statement',
    targetId: 'emp 101',
  });
  assert.equal(parseSalaryReceiptPath('/r'), null);
  assert.equal(parseSalaryReceiptPath('/r/s'), null);
  assert.equal(parseSalaryReceiptPath('/receipt'), null);
  assert.equal(parseSalaryReceiptPath('/receipt/statement'), null);
});

test('offer letter public route helpers parse short /o/ and /offer/ links cleanly', () => {
  assert.equal(isOfferLetterPathname('/o/emp-101'), true);
  assert.equal(isOfferLetterPathname('/offer/emp-101'), true);
  assert.equal(isOfferLetterPathname('/o/'), true);
  assert.equal(isOfferLetterPathname('/employee-list'), false);

  assert.deepEqual(parseOfferLetterPath('/o/emp-101'), { employeeId: 'emp-101' });
  assert.deepEqual(parseOfferLetterPath('/offer/emp%20102'), { employeeId: 'emp 102' });
  assert.equal(parseOfferLetterPath('/o'), null);
  assert.equal(parseOfferLetterPath('/offer'), null);
});
