import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRoutePath,
  parsePathname,
  getRouteTitle,
  TAB_ROUTE_PATHS,
} from './routing.ts';

test('TAB_ROUTE_PATHS and buildRoutePath generate clean individual URLs for every workspace view', () => {
  assert.equal(buildRoutePath('dashboard'), '/dashboard');
  assert.equal(buildRoutePath('attendance'), '/daily-attendance');
  assert.equal(buildRoutePath('employee-sheets'), '/employee-sheets');
  assert.equal(
    buildRoutePath('employee-sheets', { employeeId: 'emp-101' }),
    '/employee-sheets/emp-101'
  );
  assert.equal(buildRoutePath('employees'), '/employee-list');
  assert.equal(buildRoutePath('analytics'), '/analytics');
  assert.equal(buildRoutePath('settings'), '/settings');
  assert.equal(Object.keys(TAB_ROUTE_PATHS).length, 6);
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
  assert.equal(getRouteTitle('dashboard', 'RunBD', false), 'Admin Login · RunBD');
  assert.equal(getRouteTitle('attendance', 'RunBD', true), 'Daily Attendance · RunBD');
  assert.equal(getRouteTitle('employees', 'RunBD', true), 'Employee List · RunBD');
});
