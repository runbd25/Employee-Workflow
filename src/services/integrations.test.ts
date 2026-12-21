import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SUPABASE_URL,
  DEFAULT_SUPABASE_ANON_KEY,
  DEFAULT_GOOGLE_SHEETS_WEBHOOK_URL,
  getIntegrationConfig,
  saveIntegrationConfig,
  resetIntegrationConfigToDefaults,
  hasCustomIntegrationOverrides,
  isSupabaseConfigured,
  isGoogleSheetsConfigured,
  isValidHttpUrl,
} from './integrations.ts';
import {
  mapEmployeeToRow,
  mapRowToEmployee,
  mapAttendanceToRow,
  mapRowToAttendance,
  formatSupabaseError,
  isMissingTableError,
  isRlsPermissionError,
  isMissingColumnError,
  buildLegacyEmployeeRow,
  EXTENDED_EMPLOYEE_COLUMNS,
  FULL_EMPLOYEE_COLUMNS,
  BASE_EMPLOYEE_COLUMNS,
  CORE_EMPLOYEE_COLUMNS,
} from './supabaseClient.ts';
import {
  buildEmployeeWebhookPayload,
  buildAttendanceWebhookPayload,
  buildEmployeeSheetInitPayload,
  buildSalaryPaymentWebhookPayload,
  buildEmployeeSalarySheetInitPayload,
  GOOGLE_APPS_SCRIPT_SNIPPET,
  getAttendanceSyncKey,
  getSyncedAttendanceLedger,
  isAttendanceSyncedToSheets,
  markAttendanceSyncedToSheets,
  filterUnsyncedAttendanceRecords,
  SHEETS_SYNC_LEDGER_KEY,
} from './googleSheets.ts';
import { AttendanceRecord, Employee, SalaryPayment } from '../types.ts';

const sampleEmployee: Employee = {
  id: 'emp-101',
  name: 'Nadia Rahman',
  fatherName: 'Md. Abdur Rahman',
  motherName: 'Mrs. Fatema Begum',
  nid: '19922612345678901',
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

test('getIntegrationConfig defaults to hardcoded constants and respects localStorage overrides and reset', () => {
  const store = new Map<string, string>();
  const prevStorage = (globalThis as unknown as { localStorage?: Storage }).localStorage;
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };

  try {
    // 1. Empty localStorage -> hardcoded defaults immediately active
    const initial = getIntegrationConfig();
    assert.equal(initial.supabaseUrl, 'https://qqgezkeyrwptizphoxwf.supabase.co');
    assert.equal(initial.supabaseAnonKey, DEFAULT_SUPABASE_ANON_KEY);
    assert.equal(
      initial.googleSheetsWebhookUrl,
      'https://script.google.com/macros/s/AKfycbyZ_BtFBKmlOwxhol62l17Jxz2ixUQg5FWDnH0xLHDbCObRZJGH8AoHKx5p6C3XPS43/exec'
    );
    assert.equal(isSupabaseConfigured(initial), true);
    assert.equal(isGoogleSheetsConfigured(initial), true);
    assert.equal(hasCustomIntegrationOverrides(initial), false);

    // 2. Previously saved retired default URLs upgrade seamlessly while preserving sync timestamp
    for (const legacyUrl of [
      'https://script.google.com/macros/s/AKfycbyltdWBhpPdy7acCPathSFqzc2uCijCTSQRTaDMe67uVSw57FHNHX3P95Q-7Y_-HgmU/exec',
      'https://script.google.com/macros/s/AKfycbyiCzL1mqJul7_wzJGSuwABk9g1-sMRfufPUZOKxuSIjvFUPGcFw3ETs2FbMTvukhbb/exec',
      'https://script.google.com/macros/s/AKfycbwlo_hRRDVPOq02jeA2gi4jElbFXIGOUFYFW_vMdwoPSKZojtlnbREZXNTZj8CswLzb/exec',
    ]) {
      store.set(
        'workforce_integrations_v1',
        JSON.stringify({
          supabaseUrl: DEFAULT_SUPABASE_URL,
          supabaseAnonKey: DEFAULT_SUPABASE_ANON_KEY,
          googleSheetsWebhookUrl: legacyUrl,
          lastGoogleSheetsSyncAt: '2026-12-12T08:00:00.000Z',
        })
      );
      const migrated = getIntegrationConfig();
      assert.equal(migrated.googleSheetsWebhookUrl, DEFAULT_GOOGLE_SHEETS_WEBHOOK_URL);
      assert.equal(migrated.lastGoogleSheetsSyncAt, '2026-12-12T08:00:00.000Z');
      assert.equal(hasCustomIntegrationOverrides(migrated), false);
    }

    // 3. Partial override in localStorage preserves custom value and falls back to code defaults for blank fields
    store.set(
      'workforce_integrations_v1',
      JSON.stringify({
        supabaseUrl: 'https://custom-override.supabase.co',
        supabaseAnonKey: '',
        googleSheetsWebhookUrl: '   ',
      })
    );
    const partial = getIntegrationConfig();
    assert.equal(partial.supabaseUrl, 'https://custom-override.supabase.co');
    assert.equal(partial.supabaseAnonKey, DEFAULT_SUPABASE_ANON_KEY);
    assert.equal(partial.googleSheetsWebhookUrl, DEFAULT_GOOGLE_SHEETS_WEBHOOK_URL);
    assert.equal(hasCustomIntegrationOverrides(partial), true);

    // 3. Full save + reset restores exact code defaults
    saveIntegrationConfig({
      supabaseUrl: 'https://another-project.supabase.co',
      supabaseAnonKey: 'custom_anon_key_1234567890',
      googleSheetsWebhookUrl: 'https://script.google.com/macros/s/custom/exec',
    });
    assert.equal(hasCustomIntegrationOverrides(), true);

    const restored = resetIntegrationConfigToDefaults();
    assert.equal(restored.supabaseUrl, DEFAULT_SUPABASE_URL);
    assert.equal(restored.supabaseAnonKey, DEFAULT_SUPABASE_ANON_KEY);
    assert.equal(restored.googleSheetsWebhookUrl, DEFAULT_GOOGLE_SHEETS_WEBHOOK_URL);
    assert.equal(hasCustomIntegrationOverrides(restored), false);
  } finally {
    if (prevStorage === undefined) {
      delete (globalThis as unknown as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as unknown as { localStorage: Storage }).localStorage = prevStorage;
    }
  }
});

test('Supabase employee row mapping preserves all fields cleanly', () => {
  const row = mapEmployeeToRow(sampleEmployee);
  assert.equal(row.hired_date, '2026-11-28');
  assert.equal(row.photo_url, 'https://example.com/avatar.jpg');
  assert.equal(row.salary, 45000);
  assert.equal(row.father_name, 'Md. Abdur Rahman');
  assert.equal(row.mother_name, 'Mrs. Fatema Begum');
  assert.equal(row.nid, '19922612345678901');

  const mappedBack = mapRowToEmployee(row);
  assert.deepEqual(mappedBack, sampleEmployee);

  const emptyPhotoMapped = mapRowToEmployee({ ...row, photo_url: '' });
  assert.equal(emptyPhotoMapped.avatarUrl, '');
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

test('Supabase legacy employee column fallback detects missing columns and strips optional fields safely', () => {
  assert.equal(
    isMissingColumnError({ message: 'column employees.father_name does not exist', code: '42703' }, 400),
    true
  );
  assert.equal(
    isMissingColumnError({ message: "Could not find the 'nid' column of 'employees' in the schema cache", code: 'PGRST204' }, 400),
    true
  );
  assert.equal(
    isMissingColumnError({ message: 'column photo_url does not exist' }, 400),
    true
  );
  assert.equal(
    isMissingColumnError({ message: 'permission denied for table employees', code: '42501' }, 401),
    false
  );
  assert.equal(
    isMissingColumnError({ message: 'relation "employees" does not exist', code: '42P01' }, 400),
    false
  );

  const fullRow = mapEmployeeToRow(sampleEmployee);
  const baseRow = buildLegacyEmployeeRow(fullRow, 'base');
  assert.equal('father_name' in baseRow, false);
  assert.equal('mother_name' in baseRow, false);
  assert.equal('nid' in baseRow, false);
  assert.equal(baseRow.photo_url, 'https://example.com/avatar.jpg');
  assert.equal(baseRow.name, 'Nadia Rahman');

  const coreRow = buildLegacyEmployeeRow(fullRow, 'core');
  assert.equal('father_name' in coreRow, false);
  assert.equal('mother_name' in coreRow, false);
  assert.equal('nid' in coreRow, false);
  assert.equal('photo_url' in coreRow, false);
  assert.equal(coreRow.salary, 45000);

  assert.ok(FULL_EMPLOYEE_COLUMNS.includes('father_name'));
  assert.ok(!BASE_EMPLOYEE_COLUMNS.includes('father_name'));
  assert.ok(BASE_EMPLOYEE_COLUMNS.includes('photo_url'));
  assert.ok(!CORE_EMPLOYEE_COLUMNS.includes('photo_url'));
});

test('Google Sheets employee webhook payload matches exact required schema', () => {
  const payload = buildEmployeeWebhookPayload(sampleEmployee);
  assert.deepEqual(payload, {
    type: 'employee',
    id: 'emp-101',
    name: 'Nadia Rahman',
    father_name: 'Md. Abdur Rahman',
    mother_name: 'Mrs. Fatema Begum',
    nid: '19922612345678901',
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

test('Google Sheets sync ledger blocks duplicate attendance pushes per employee per date', () => {
  const store = new Map<string, string>();
  const prevStorage = (globalThis as unknown as { localStorage?: Storage }).localStorage;
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };

  try {
    const rec1: AttendanceRecord = { ...sampleAttendance, employeeId: 'emp-1', date: '2026-12-12' };
    const rec2: AttendanceRecord = { ...sampleAttendance, employeeId: 'emp-2', date: '2026-12-12' };
    const rec3NextDay: AttendanceRecord = { ...sampleAttendance, employeeId: 'emp-1', date: '2026-12-13' };

    assert.equal(getAttendanceSyncKey('2026-12-12', 'emp-1'), '2026-12-12::emp-1');
    assert.equal(isAttendanceSyncedToSheets('2026-12-12', 'emp-1'), false);

    // Deduplicates even within the same batch
    const initialFilter = filterUnsyncedAttendanceRecords([rec1, rec1, rec2]);
    assert.equal(initialFilter.unsynced.length, 2);
    assert.equal(initialFilter.skippedCount, 1);

    // Mark rec1 as synced -> stored under SHEETS_SYNC_LEDGER_KEY
    markAttendanceSyncedToSheets([rec1], '2026-12-12T10:00:00.000Z');
    assert.ok(store.has(SHEETS_SYNC_LEDGER_KEY));
    assert.equal(isAttendanceSyncedToSheets('2026-12-12', 'emp-1'), true);
    assert.equal(isAttendanceSyncedToSheets('2026-12-12', 'emp-2'), false);
    assert.equal(isAttendanceSyncedToSheets('2026-12-13', 'emp-1'), false);

    // Re-saving or re-syncing [rec1, rec2, rec3NextDay] must block rec1 and allow only rec2 + rec3NextDay
    const secondFilter = filterUnsyncedAttendanceRecords([rec1, rec2, rec3NextDay]);
    assert.deepEqual(
      secondFilter.unsynced.map((r) => `${r.date}::${r.employeeId}`),
      ['2026-12-12::emp-2', '2026-12-13::emp-1']
    );
    assert.equal(secondFilter.skippedCount, 1);

    // Mark all remaining -> subsequent sync has 0 unsynced and blocks everything
    markAttendanceSyncedToSheets([rec2]);
    const thirdFilter = filterUnsyncedAttendanceRecords([rec1, rec2], getSyncedAttendanceLedger());
    assert.equal(thirdFilter.unsynced.length, 0);
    assert.equal(thirdFilter.skippedCount, 2);
  } finally {
    if (prevStorage === undefined) {
      delete (globalThis as unknown as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as unknown as { localStorage: Storage }).localStorage = prevStorage;
    }
  }
});

test('Google Sheets attendance enrichment & employee_sheet_init payload support per-employee tabs', () => {
  const enriched = buildAttendanceWebhookPayload(
    sampleAttendance,
    sampleEmployee.name,
    sampleEmployee
  );
  assert.equal(enriched.sheet_tab_name, 'Nadia Rahman');
  assert.equal(enriched.employee_id, 'emp-101');
  assert.equal(enriched.department, 'Engineering');
  assert.equal(enriched.overtime_hours, 0.3);

  const initPayload = buildEmployeeSheetInitPayload(sampleEmployee, [sampleAttendance]);
  assert.equal(initPayload.type, 'employee_sheet_init');
  assert.equal(initPayload.sheet_tab_name, 'Nadia Rahman');
  assert.equal(initPayload.records.length, 1);
  assert.equal(initPayload.records[0].date, '2026-11-28');
  assert.equal(initPayload.records[0].overtime_hours, 0.3);

  assert.ok(GOOGLE_APPS_SCRIPT_SNIPPET.includes("data.type === 'employee_sheet_init'"));
  assert.ok(GOOGLE_APPS_SCRIPT_SNIPPET.includes('ensureEmployeeTab_'));
});

test('Supabase extended employee payout columns fallback and Apps Script salary upsert/dedupe work', () => {
  const empWithPayout: Employee = {
    ...sampleEmployee,
    preferredPaymentMethod: 'Nagad',
    bkashNumber: '01711111111',
    nagadNumber: '01922222222',
    rocketNumber: '01833333333',
    bankAccount: 'City Bank 12345',
  };

  const row = mapEmployeeToRow(empWithPayout);
  assert.equal(row.preferred_payment_method, 'Nagad');
  assert.equal(row.bkash_number, '01711111111');
  assert.equal(row.nagad_number, '01922222222');
  assert.equal(row.rocket_number, '01833333333');
  assert.equal(row.bank_account, 'City Bank 12345');

  const mappedBack = mapRowToEmployee(row);
  assert.deepEqual(mappedBack, empWithPayout);

  const fullFallback = buildLegacyEmployeeRow(row, 'full');
  assert.equal('preferred_payment_method' in fullFallback, false);
  assert.equal('bkash_number' in fullFallback, false);
  assert.equal('father_name' in fullFallback, true);
  assert.ok(EXTENDED_EMPLOYEE_COLUMNS.includes('bkash_number'));
  assert.ok(!FULL_EMPLOYEE_COLUMNS.includes('bkash_number'));

  // Apps Script salary_payment must upsert in place by Payment ID, handle delete, and reject duplicate TrxID
  assert.ok(GOOGLE_APPS_SCRIPT_SNIPPET.includes("action === 'delete'"));
  assert.ok(GOOGLE_APPS_SCRIPT_SNIPPET.includes('salSheet.deleteRow'));
  assert.ok(GOOGLE_APPS_SCRIPT_SNIPPET.includes('salSheet.getRange(existingRowIndex + 1, 1, 1, salRow.length).setValues'));
  assert.ok(GOOGLE_APPS_SCRIPT_SNIPPET.includes('duplicate: true'));
});

test('per-employee salary tab payloads and Apps Script dual-tab sync work cleanly', () => {
  const empWithPref: Employee = {
    ...sampleEmployee,
    preferredPaymentMethod: 'bKash',
    bkashNumber: '01711000001',
  };
  const payments: SalaryPayment[] = [
    {
      id: 'pay-2',
      employeeId: empWithPref.id,
      employeeName: empWithPref.name,
      salaryMonth: '2026-12',
      paymentDate: '2026-12-10',
      amount: 5000,
      method: 'Nagad',
      accountNumber: '01911000001',
      transactionId: 'NG999',
      note: '2nd',
      recordedBy: 'Admin',
      createdAt: '2026-12-10T10:00:00.000Z',
    },
    {
      id: 'pay-1',
      employeeId: empWithPref.id,
      employeeName: empWithPref.name,
      salaryMonth: '2026-12',
      paymentDate: '2026-12-03',
      amount: 10000,
      method: 'bKash',
      accountNumber: '01711000001',
      transactionId: 'BK111',
      note: '1st',
      recordedBy: 'Admin',
      createdAt: '2026-12-03T10:00:00.000Z',
    },
    {
      id: 'pay-other',
      employeeId: 'other-emp',
      employeeName: 'Someone Else',
      salaryMonth: '2026-12',
      paymentDate: '2026-12-05',
      amount: 3000,
      method: 'Cash',
      createdAt: '2026-12-05T10:00:00.000Z',
    },
  ];

  // Single payment webhook includes salary_tab_name + employee metadata
  const webhookPayload = buildSalaryPaymentWebhookPayload(payments[0], 'update', empWithPref);
  assert.equal(webhookPayload.type, 'salary_payment');
  assert.equal(webhookPayload.action, 'update');
  assert.equal(webhookPayload.salary_tab_name, 'Nadia Rahman - Salary');
  assert.equal(webhookPayload.monthly_salary, 45000);
  assert.equal(webhookPayload.preferred_method, 'bKash');
  assert.equal(webhookPayload.department, 'Engineering');

  // Bulk init payload isolates employee payments sorted chronologically
  const initPayload = buildEmployeeSalarySheetInitPayload(empWithPref, payments);
  assert.equal(initPayload.type, 'employee_salary_sheet_init');
  assert.equal(initPayload.salary_tab_name, 'Nadia Rahman - Salary');
  assert.equal(initPayload.monthly_salary, 45000);
  assert.equal(initPayload.payments.length, 2);
  assert.equal(initPayload.payments[0].id, 'pay-1');
  assert.equal(initPayload.payments[1].id, 'pay-2');

  // Apps Script includes separate salary tab helpers, formulas, init handler, and dual-write on create/update/delete
  assert.ok(GOOGLE_APPS_SCRIPT_SNIPPET.includes('function sanitizeSalaryTabName_'));
  assert.ok(GOOGLE_APPS_SCRIPT_SNIPPET.includes('function ensureEmployeeSalaryTab_'));
  assert.ok(GOOGLE_APPS_SCRIPT_SNIPPET.includes('function upsertPersonalSalaryRow_'));
  assert.ok(GOOGLE_APPS_SCRIPT_SNIPPET.includes("data.type === 'employee_salary_sheet_init'"));
  assert.ok(GOOGLE_APPS_SCRIPT_SNIPPET.includes("'=SUM(D7:D)'"));
  assert.ok(GOOGLE_APPS_SCRIPT_SNIPPET.includes("'=IF(A4>0,MAX(0,A4-B4),0)'"));
  assert.ok(GOOGLE_APPS_SCRIPT_SNIPPET.includes("'=SUMIF(E7:E,\"bKash\",D7:D)'"));
  assert.ok(GOOGLE_APPS_SCRIPT_SNIPPET.includes("upsertPersonalSalaryRow_(delTab, [], targetId, 'delete')"));
  assert.ok(GOOGLE_APPS_SCRIPT_SNIPPET.includes('upsertPersonalSalaryRow_(personalSalTab, personalSalRow, targetId, action)'));
});

