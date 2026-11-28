import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidHttpUrl } from './integrations.ts';
import {
  mapEmployeeToRow,
  mapRowToEmployee,
  mapAttendanceToRow,
  mapRowToAttendance,
  formatSupabaseError,
  isMissingTableError,
  isRlsPermissionError,
} from './supabaseClient.ts';
import {
  buildEmployeeWebhookPayload,
  buildAttendanceWebhookPayload,
} from './googleSheets.ts';
import { AttendanceRecord, Employee } from '../types.ts';

const sampleEmployee: Employee = {
  id: 'emp-101',
  name: 'Nadia Rahman',
  role: 'Senior Software Engineer',
  department: 'Engineering',
  email: 'nadia@company.bd',
  phone: '+880 1711-000001',
  hiredDate: '2026-11-28',
  salary: 45000,
  address: 'Banani, Dhaka',
  status: 'Active',
  avatarUrl: 'https://example.com/avatar.jpg',
};

const sampleAttendance: AttendanceRecord = {
  id: 'att-emp-101-2026-11-28',
  employeeId: 'emp-101',
  date: '2026-11-28',
  status: 'Late',
  checkInTime: '10:15',
  checkOutTime: '19:30',
  workingHours: 9.3,
  overtimeHours: 0.3,
  notes: 'Traffic delay',
};

test('isValidHttpUrl accepts valid https/http URLs and rejects invalid values', () => {
  assert.equal(isValidHttpUrl('https://xyz.supabase.co'), true);
  assert.equal(isValidHttpUrl('https://script.google.com/macros/s/abc/exec'), true);
  assert.equal(isValidHttpUrl('not-a-url'), false);
  assert.equal(isValidHttpUrl('ftp://example.com'), false);
  assert.equal(isValidHttpUrl(''), false);
});

test('Supabase employee row mapping preserves all fields cleanly', () => {
  const row = mapEmployeeToRow(sampleEmployee);
  assert.equal(row.hired_date, '2026-11-28');
  assert.equal(row.photo_url, 'https://example.com/avatar.jpg');
  assert.equal(row.salary, 45000);

  const mappedBack = mapRowToEmployee(row);
  assert.deepEqual(mappedBack, sampleEmployee);
});

test('Supabase attendance row mapping preserves employee_name and hours cleanly', () => {
  const row = mapAttendanceToRow(sampleAttendance, sampleEmployee.name);
  assert.equal(row.employee_id, 'emp-101');
  assert.equal(row.employee_name, 'Nadia Rahman');
  assert.equal(row.check_in, '10:15');
  assert.equal(row.check_out, '19:30');
  assert.equal(row.working_hours, 9.3);
  assert.equal(row.note, 'Traffic delay');

  const mappedBack = mapRowToAttendance(row);
  assert.equal(mappedBack.employeeId, 'emp-101');
  assert.equal(mappedBack.checkInTime, '10:15');
  assert.equal(mappedBack.checkOutTime, '19:30');
  assert.equal(mappedBack.workingHours, 9.3);
  assert.equal(mappedBack.notes, 'Traffic delay');
});

test('formatSupabaseError never returns empty string even when PostgREST message is blank', () => {
  assert.equal(
    formatSupabaseError({ message: '', code: '' }, 404, 'Table missing'),
    'HTTP 404 (Table missing)'
  );
  assert.equal(
    formatSupabaseError({ message: "Could not find the table 'public.employees'", code: 'PGRST205' }, 404),
    "Could not find the table 'public.employees' (PGRST205)"
  );
  assert.equal(isMissingTableError({ message: '', code: 'PGRST205' }, 404), true);
  assert.equal(isMissingTableError({ message: 'relation "public.employees" does not exist', code: '42P01' }, 400), true);
  assert.equal(isMissingTableError({ message: 'Invalid API key', code: '401' }, 401), false);
  assert.equal(isRlsPermissionError({ message: 'permission denied for table employees', code: '42501' }, 401), true);
  assert.equal(isRlsPermissionError({ message: '', code: '' }, 403), true);
  assert.equal(isRlsPermissionError({ message: 'ok', code: '200' }, 200), false);
});

test('Google Sheets employee webhook payload matches exact required schema', () => {
  const payload = buildEmployeeWebhookPayload(sampleEmployee);
  assert.deepEqual(payload, {
    type: 'employee',
    id: 'emp-101',
    name: 'Nadia Rahman',
    role: 'Senior Software Engineer',
    department: 'Engineering',
    phone: '+880 1711-000001',
    email: 'nadia@company.bd',
    salary: 45000,
    status: 'Active',
  });
});

test('Google Sheets attendance webhook payload matches exact required schema', () => {
  const payload = buildAttendanceWebhookPayload(sampleAttendance, sampleEmployee.name);
  assert.deepEqual(payload, {
    type: 'attendance',
    date: '2026-11-28',
    employee_name: 'Nadia Rahman',
    status: 'Late',
    check_in: '10:15',
    check_out: '19:30',
    working_hours: 9.3,
    note: 'Traffic delay',
  });
});
