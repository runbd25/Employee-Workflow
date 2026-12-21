import { AttendanceRecord, Employee, EmployeeApplication, IntegrationConfig, SalaryPayment } from '../types';
import { getIntegrationConfig, isGoogleSheetsConfigured, markGoogleSheetsSynced } from './integrations';
import { buildEmployeeAttendanceSheet, buildEmployeeSheetTabName } from '../utils/attendanceUtils';
import {
  buildEmployeeSalarySheetTabName,
  getEmployeePreferredMethod,
} from '../utils/salaryUtils';
import {
  DEFAULT_APPLICATION_WHATSAPP_NUMBER,
  buildApplicationWhatsAppUrl,
  formatApplicationWhatsAppMessage,
} from '../utils/applicationUtils';

export interface EmployeeWebhookPayload {
  type: 'employee';
  id: string;
  name: string;
  father_name: string;
  mother_name: string;
  nid: string;
  role: string;
  department: string;
  phone: string;
  email: string;
  salary: number;
  status: string;
}

export interface AttendanceWebhookPayload {
  type: 'attendance';
  date: string;
  employee_name: string;
  status: string;
  check_in: string;
  check_out: string;
  working_hours: number;
  note: string;
  employee_id?: string;
  role?: string;
  department?: string;
  overtime_hours?: number;
  sheet_tab_name?: string;
}

export interface EmployeeSheetInitPayload {
  type: 'employee_sheet_init';
  employee_id: string;
  employee_name: string;
  sheet_tab_name: string;
  role: string;
  department: string;
  phone: string;
  email: string;
  hired_date: string;
  status: string;
  records: Array<{
    date: string;
    status: string;
    check_in: string;
    check_out: string;
    working_hours: number;
    overtime_hours: number;
    note: string;
  }>;
}

export interface ApplicationNotificationWebhookPayload {
  type: 'application_notification';
  reference_no: string;
  employee_id: string;
  employee_name: string;
  role: string;
  department: string;
  application_type: string;
  leave_subtype: string;
  from_date: string;
  to_date: string;
  total_days: number;
  subject: string;
  body: string;
  status: string;
  whatsapp_number: string;
  whatsapp_url: string;
  message: string;
}

export interface SalaryPaymentWebhookPayload {
  type: 'salary_payment';
  action?: 'create' | 'update' | 'delete';
  id: string;
  employee_id: string;
  employee_name: string;
  salary_tab_name?: string;
  monthly_salary?: number;
  role?: string;
  department?: string;
  phone?: string;
  preferred_method?: string;
  salary_month: string;
  payment_date: string;
  amount: number;
  method: string;
  account_number: string;
  transaction_id: string;
  note: string;
  recorded_by: string;
}

export interface EmployeeSalarySheetInitPayload {
  type: 'employee_salary_sheet_init';
  employee_id: string;
  employee_name: string;
  salary_tab_name: string;
  role: string;
  department: string;
  phone: string;
  email: string;
  monthly_salary: number;
  preferred_method: string;
  status: string;
  payments: Array<{
    id: string;
    payment_date: string;
    salary_month: string;
    amount: number;
    method: string;
    account_number: string;
    transaction_id: string;
    note: string;
    recorded_by: string;
  }>;
}

export function buildEmployeeWebhookPayload(emp: Employee): EmployeeWebhookPayload {
  return {
    type: 'employee',
    id: emp.id,
    name: emp.name,
    father_name: emp.fatherName || '',
    mother_name: emp.motherName || '',
    nid: emp.nid || '',
    role: emp.role,
    department: emp.department,
    phone: emp.phone,
    email: emp.email,
    salary: Number(emp.salary) || 0,
    status: emp.status,
  };
}

export function buildAttendanceWebhookPayload(
  record: AttendanceRecord,
  employeeName: string,
  employee?: Employee
): AttendanceWebhookPayload {
  const base: AttendanceWebhookPayload = {
    type: 'attendance',
    date: record.date,
    employee_name: employeeName,
    status: record.status,
    check_in: record.checkInTime || '',
    check_out: record.checkOutTime || '',
    working_hours: Number(record.workingHours ?? 0),
    note: record.notes || '',
  };

  if (employee) {
    base.employee_id = employee.id;
    base.role = employee.role;
    base.department = employee.department;
    base.overtime_hours = Number(record.overtimeHours ?? 0);
    base.sheet_tab_name = buildEmployeeSheetTabName(employee.name, employee.id);
  }

  return base;
}

export function buildEmployeeSheetInitPayload(
  employee: Employee,
  attendanceRecords: AttendanceRecord[],
  workStartTime: string = '10:00',
  workEndTime: string = '19:00'
): EmployeeSheetInitPayload {
  const sheet = buildEmployeeAttendanceSheet(
    employee,
    attendanceRecords,
    workStartTime,
    workEndTime,
    'asc'
  );

  return {
    type: 'employee_sheet_init',
    employee_id: employee.id,
    employee_name: employee.name,
    sheet_tab_name: sheet.sheetTabName,
    role: employee.role,
    department: employee.department,
    phone: employee.phone || '',
    email: employee.email || '',
    hired_date: employee.hiredDate || '',
    status: employee.status,
    records: sheet.records.map((row) => ({
      date: row.date,
      status: row.status,
      check_in: row.checkInTime,
      check_out: row.checkOutTime,
      working_hours: row.workingHours,
      overtime_hours: row.overtimeHours,
      note: row.notes,
    })),
  };
}

export function buildSalaryPaymentWebhookPayload(
  payment: SalaryPayment,
  action: 'create' | 'update' | 'delete' = 'create',
  employee?: Employee
): SalaryPaymentWebhookPayload {
  const empName = employee?.name || payment.employeeName;
  const empId = employee?.id || payment.employeeId;
  const payload: SalaryPaymentWebhookPayload = {
    type: 'salary_payment',
    action,
    id: payment.id,
    employee_id: empId,
    employee_name: empName,
    salary_tab_name: buildEmployeeSalarySheetTabName(empName, empId),
    salary_month: payment.salaryMonth,
    payment_date: payment.paymentDate,
    amount: Number(payment.amount) || 0,
    method: payment.method,
    account_number: payment.accountNumber || '',
    transaction_id: payment.transactionId || '',
    note: payment.note || '',
    recorded_by: payment.recordedBy || '',
  };

  if (employee) {
    payload.monthly_salary = Math.max(0, Math.round(Number(employee.salary) || 0));
    payload.role = employee.role;
    payload.department = employee.department;
    payload.phone = employee.phone || '';
    payload.preferred_method = getEmployeePreferredMethod(employee);
  }

  return payload;
}

export function buildEmployeeSalarySheetInitPayload(
  employee: Employee,
  allPayments: SalaryPayment[]
): EmployeeSalarySheetInitPayload {
  const empPayments = allPayments
    .filter((p) => p.employeeId === employee.id)
    .slice()
    .sort((a, b) => {
      const dateCmp = (a.paymentDate || '').localeCompare(b.paymentDate || '');
      if (dateCmp !== 0) return dateCmp;
      return (a.createdAt || '').localeCompare(b.createdAt || '');
    });

  return {
    type: 'employee_salary_sheet_init',
    employee_id: employee.id,
    employee_name: employee.name,
    salary_tab_name: buildEmployeeSalarySheetTabName(employee.name, employee.id),
    role: employee.role,
    department: employee.department,
    phone: employee.phone || '',
    email: employee.email || '',
    monthly_salary: Math.max(0, Math.round(Number(employee.salary) || 0)),
    preferred_method: getEmployeePreferredMethod(employee),
    status: employee.status,
    payments: empPayments.map((p) => ({
      id: p.id,
      payment_date: p.paymentDate,
      salary_month: p.salaryMonth,
      amount: Number(p.amount) || 0,
      method: p.method,
      account_number: p.accountNumber || '',
      transaction_id: p.transactionId || '',
      note: p.note || '',
      recorded_by: p.recordedBy || '',
    })),
  };
}

export async function postToGoogleSheetsWebhook(
  webhookUrl: string,
  payload:
    | EmployeeWebhookPayload
    | AttendanceWebhookPayload
    | EmployeeSheetInitPayload
    | EmployeeSalarySheetInitPayload
    | ApplicationNotificationWebhookPayload
    | SalaryPaymentWebhookPayload
    | { type: 'ping' }
): Promise<{ ok: boolean; error?: string }> {
  const url = webhookUrl.trim();
  if (!url) {
    return { ok: false, error: 'Google Sheets Webhook URL is not configured.' };
  }

  const body = JSON.stringify(payload);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body,
    });

    if (!response.ok && response.type !== 'opaque') {
      return { ok: false, error: `Webhook returned HTTP ${response.status}` };
    }
    return { ok: true };
  } catch (err) {
    // Google Apps Script 302 redirects can trigger CORS read errors even when POST succeeds;
    // retry once in no-cors mode with text/plain simple request so the payload reaches Apps Script.
    try {
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body,
      });
      return { ok: true };
    } catch (fallbackErr) {
      return {
        ok: false,
        error:
          fallbackErr instanceof Error
            ? fallbackErr.message
            : err instanceof Error
              ? err.message
              : 'Network error posting to Google Sheets webhook.',
      };
    }
  }
}

export async function syncEmployeeToGoogleSheets(
  employee: Employee,
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ synced: boolean; error?: string }> {
  if (!isGoogleSheetsConfigured(config)) {
    return { synced: false };
  }
  const payload = buildEmployeeWebhookPayload(employee);
  const res = await postToGoogleSheetsWebhook(config.googleSheetsWebhookUrl, payload);
  if (res.ok) {
    markGoogleSheetsSynced();
    return { synced: true };
  }
  return { synced: false, error: res.error };
}

export const SHEETS_SYNC_LEDGER_KEY = 'workforce_sheets_synced_attendance_v1';

export function getAttendanceSyncKey(date: string, employeeId: string): string {
  return `${date}::${employeeId}`;
}

export function getSyncedAttendanceLedger(): Record<string, string> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(SHEETS_SYNC_LEDGER_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

function saveSyncedAttendanceLedger(ledger: Record<string, string>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SHEETS_SYNC_LEDGER_KEY, JSON.stringify(ledger));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function isAttendanceSyncedToSheets(
  date: string,
  employeeId: string,
  ledger: Record<string, string> = getSyncedAttendanceLedger()
): boolean {
  return Boolean(ledger[getAttendanceSyncKey(date, employeeId)]);
}

export function markAttendanceSyncedToSheets(
  records: AttendanceRecord[],
  timestamp: string = new Date().toISOString()
): Record<string, string> {
  const next = { ...getSyncedAttendanceLedger() };
  records.forEach((rec) => {
    if (rec.date && rec.employeeId) {
      next[getAttendanceSyncKey(rec.date, rec.employeeId)] = timestamp;
    }
  });
  saveSyncedAttendanceLedger(next);
  return next;
}

export function filterUnsyncedAttendanceRecords(
  records: AttendanceRecord[],
  ledger: Record<string, string> = getSyncedAttendanceLedger()
): { unsynced: AttendanceRecord[]; skippedCount: number } {
  const unsynced: AttendanceRecord[] = [];
  const seenInBatch = new Set<string>();
  let skippedCount = 0;

  records.forEach((rec) => {
    const key = getAttendanceSyncKey(rec.date, rec.employeeId);
    if (ledger[key] || seenInBatch.has(key)) {
      skippedCount += 1;
      return;
    }
    seenInBatch.add(key);
    unsynced.push(rec);
  });

  return { unsynced, skippedCount };
}

export async function syncAttendanceBatchToGoogleSheets(
  records: AttendanceRecord[],
  employees: Employee[],
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ syncedCount: number; failedCount: number; skippedCount: number; error?: string }> {
  if (!isGoogleSheetsConfigured(config) || records.length === 0) {
    return { syncedCount: 0, failedCount: 0, skippedCount: 0 };
  }

  const { unsynced, skippedCount } = filterUnsyncedAttendanceRecords(records);
  if (unsynced.length === 0) {
    return { syncedCount: 0, failedCount: 0, skippedCount };
  }

  const empById = new Map(employees.map((e) => [e.id, e]));
  let syncedCount = 0;
  let failedCount = 0;
  let lastError: string | undefined;

  for (const record of unsynced) {
    const employee = empById.get(record.employeeId);
    const name = employee?.name || 'Employee';
    const payload = buildAttendanceWebhookPayload(record, name, employee);
    const res = await postToGoogleSheetsWebhook(config.googleSheetsWebhookUrl, payload);
    if (res.ok) {
      syncedCount++;
      markAttendanceSyncedToSheets([record]);
    } else {
      failedCount++;
      lastError = res.error;
    }
  }

  if (syncedCount > 0) {
    markGoogleSheetsSynced();
  }

  return { syncedCount, failedCount, skippedCount, error: lastError };
}

export async function syncEmployeeSheetTabToGoogleSheets(
  employee: Employee,
  attendanceRecords: AttendanceRecord[],
  workStartTime: string = '10:00',
  workEndTime: string = '19:00',
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ synced: boolean; error?: string }> {
  if (!isGoogleSheetsConfigured(config)) {
    return { synced: false, error: 'Google Sheets Webhook URL is not configured.' };
  }
  const payload = buildEmployeeSheetInitPayload(
    employee,
    attendanceRecords,
    workStartTime,
    workEndTime
  );
  const res = await postToGoogleSheetsWebhook(config.googleSheetsWebhookUrl, payload);
  if (res.ok) {
    markGoogleSheetsSynced();
    return { synced: true };
  }
  return { synced: false, error: res.error };
}

export async function syncAllEmployeeSheetTabsToGoogleSheets(
  employees: Employee[],
  attendanceRecords: AttendanceRecord[],
  workStartTime: string = '10:00',
  workEndTime: string = '19:00',
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ syncedTabs: number; failedTabs: number; error?: string }> {
  if (!isGoogleSheetsConfigured(config) || employees.length === 0) {
    return { syncedTabs: 0, failedTabs: 0 };
  }

  let syncedTabs = 0;
  let failedTabs = 0;
  let lastError: string | undefined;

  for (const emp of employees) {
    const res = await syncEmployeeSheetTabToGoogleSheets(
      emp,
      attendanceRecords,
      workStartTime,
      workEndTime,
      config
    );
    if (res.synced) {
      syncedTabs += 1;
    } else {
      failedTabs += 1;
      lastError = res.error;
    }
  }

  if (syncedTabs > 0) {
    markGoogleSheetsSynced();
  }

  return { syncedTabs, failedTabs, error: lastError };
}

export async function notifyApplicationWebhook(
  app: EmployeeApplication,
  options: {
    whatsappNumber?: string;
    companyName?: string;
    portalOrigin?: string;
  } = {},
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ sent: boolean; error?: string }> {
  if (!isGoogleSheetsConfigured(config)) {
    return { sent: false };
  }
  const whatsappNumber = options.whatsappNumber || DEFAULT_APPLICATION_WHATSAPP_NUMBER;
  const companyName = options.companyName || 'RunBD';
  const portalOrigin = options.portalOrigin || 'https://staff.runbd.org';
  const payload: ApplicationNotificationWebhookPayload = {
    type: 'application_notification',
    reference_no: app.referenceNo,
    employee_id: app.employeeId,
    employee_name: app.employeeName,
    role: app.employeeRole,
    department: app.employeeDepartment,
    application_type: app.type,
    leave_subtype: app.leaveSubtype || '',
    from_date: app.fromDate,
    to_date: app.toDate,
    total_days: app.totalDays,
    subject: app.subject,
    body: app.body,
    status: app.status,
    whatsapp_number: whatsappNumber,
    whatsapp_url: buildApplicationWhatsAppUrl(app, whatsappNumber, companyName, portalOrigin),
    message: formatApplicationWhatsAppMessage(app, companyName, portalOrigin),
  };
  const res = await postToGoogleSheetsWebhook(config.googleSheetsWebhookUrl, payload);
  return { sent: res.ok, error: res.error };
}

export async function notifySalaryPaymentWebhook(
  payment: SalaryPayment,
  config: IntegrationConfig = getIntegrationConfig(),
  action: 'create' | 'update' | 'delete' = 'create',
  employee?: Employee
): Promise<{ sent: boolean; error?: string }> {
  if (!isGoogleSheetsConfigured(config)) {
    return { sent: false };
  }
  const payload = buildSalaryPaymentWebhookPayload(payment, action, employee);
  const res = await postToGoogleSheetsWebhook(config.googleSheetsWebhookUrl, payload);
  return { sent: res.ok, error: res.error };
}

export async function syncEmployeeSalarySheetTabToGoogleSheets(
  employee: Employee,
  allPayments: SalaryPayment[],
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ synced: boolean; error?: string }> {
  if (!isGoogleSheetsConfigured(config)) {
    return { synced: false, error: 'Google Sheets Webhook URL is not configured.' };
  }
  const payload = buildEmployeeSalarySheetInitPayload(employee, allPayments);
  const res = await postToGoogleSheetsWebhook(config.googleSheetsWebhookUrl, payload);
  if (res.ok) {
    markGoogleSheetsSynced();
    return { synced: true };
  }
  return { synced: false, error: res.error };
}

export async function syncAllEmployeeSalaryTabsToGoogleSheets(
  employees: Employee[],
  allPayments: SalaryPayment[],
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ syncedTabs: number; failedTabs: number; error?: string }> {
  if (!isGoogleSheetsConfigured(config) || employees.length === 0) {
    return { syncedTabs: 0, failedTabs: 0 };
  }

  let syncedTabs = 0;
  let failedTabs = 0;
  let lastError: string | undefined;

  for (const emp of employees) {
    const res = await syncEmployeeSalarySheetTabToGoogleSheets(emp, allPayments, config);
    if (res.synced) {
      syncedTabs += 1;
    } else {
      failedTabs += 1;
      lastError = res.error;
    }
  }

  if (syncedTabs > 0) {
    markGoogleSheetsSynced();
  }

  return { syncedTabs, failedTabs, error: lastError };
}

export const GOOGLE_APPS_SCRIPT_SNIPPET = `function sanitizeTabName_(rawName, empId) {
  var base = String(rawName || '').replace(/[\\[\\]*?:\\/\\\\]/g, ' ').replace(/\\s+/g, ' ').trim();
  var suffix = empId ? String(empId).replace(/[\\[\\]*?:\\/\\\\]/g, '').slice(-4) : '';
  if (!base) base = suffix ? ('Employee ' + suffix) : 'Employee';
  if (base.toLowerCase() === 'employees' || base.toLowerCase() === 'attendance') {
    base = suffix ? (base + ' (' + suffix + ')') : (base + ' Staff');
  }
  return base.slice(0, 100);
}

function sanitizeSalaryTabName_(rawName, empId) {
  var tabSuffix = ' - Salary';
  var base = String(rawName || '').replace(/[\\[\\]*?:\\/\\\\]/g, ' ').replace(/\\s+/g, ' ').trim();
  var shortId = empId ? String(empId).replace(/[\\[\\]*?:\\/\\\\]/g, '').slice(-4).trim() : '';
  if (base.toLowerCase().slice(-tabSuffix.length) === tabSuffix.toLowerCase()) {
    base = base.slice(0, -tabSuffix.length).trim();
  }
  if (!base) base = shortId ? ('Employee ' + shortId) : 'Employee';
  var lower = base.toLowerCase();
  if (lower === 'employees' || lower === 'attendance' || lower === 'applications' || lower === 'salary payments') {
    base = shortId ? (base + ' (' + shortId + ')') : (base + ' Staff');
  }
  return base.slice(0, 100 - tabSuffix.length).trim() + tabSuffix;
}

function formatDateCell_(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return String(val || '').trim();
}

function ensureEmployeeTab_(ss, meta) {
  var tabName = meta.sheet_tab_name || sanitizeTabName_(meta.employee_name || meta.name, meta.employee_id || meta.id);
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
  }
  if (sheet.getLastRow() < 6) {
    sheet.clear();
    var empName = meta.employee_name || meta.name || tabName;
    sheet.getRange('A1:G1').merge().setValue('RunBD Attendance Sheet — ' + empName)
      .setBackground('#1E1B4B').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(12);
    sheet.getRange('A2:G2').setValues([[
      'ID: ' + (meta.employee_id || meta.id || '-'),
      'Role: ' + (meta.role || '-'),
      'Dept: ' + (meta.department || '-'),
      'Phone: ' + (meta.phone || '-'),
      'Email: ' + (meta.email || '-'),
      'Status: ' + (meta.status || 'Active'),
      'Updated: ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd')
    ]]).setBackground('#F8FAFC').setFontColor('#334155').setFontSize(9);

    sheet.getRange('A3:G3').setValues([[
      'Total Days', 'Present', 'Late', 'Absent', 'On Leave', 'Total Working Hrs', 'Total Overtime Hrs'
    ]]).setBackground('#EEF2FF').setFontColor('#312E81').setFontWeight('bold').setFontSize(9);

    sheet.getRange('A4:G4').setFormulas([[
      '=COUNTA(A7:A)',
      '=COUNTIF(B7:B,"Present")',
      '=COUNTIF(B7:B,"Late")',
      '=COUNTIF(B7:B,"Absent")',
      '=COUNTIF(B7:B,"Leave")',
      '=SUM(E7:E)',
      '=SUM(F7:F)'
    ]]).setBackground('#FFFFFF').setFontWeight('bold').setFontSize(11);

    sheet.getRange('A6:G6').setValues([[
      'Date', 'Status', 'Check In', 'Check Out', 'Working Hours', 'Overtime Hours', 'Note'
    ]]).setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(10);

    sheet.setFrozenRows(6);
    sheet.setColumnWidths(1, 7, 130);
  }
  return sheet;
}

function ensureEmployeeSalaryTab_(ss, meta) {
  var tabName = meta.salary_tab_name || sanitizeSalaryTabName_(meta.employee_name || meta.name, meta.employee_id || meta.id);
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
  }
  var monthlySalary = Number(meta.monthly_salary || meta.salary || 0);
  if (sheet.getLastRow() < 6) {
    sheet.clear();
    var empName = meta.employee_name || meta.name || tabName;
    sheet.getRange('A1:I1').merge().setValue('RunBD Salary & Payout Ledger — ' + empName)
      .setBackground('#064E3B').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(12);
    sheet.getRange('A2:I2').setValues([[
      'ID: ' + (meta.employee_id || meta.id || '-'),
      'Role: ' + (meta.role || '-'),
      'Dept: ' + (meta.department || '-'),
      'Phone: ' + (meta.phone || '-'),
      'Email: ' + (meta.email || '-'),
      'Method: ' + (meta.preferred_method || '-'),
      'Status: ' + (meta.status || 'Active'),
      'Currency: BDT',
      'Updated: ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd')
    ]]).setBackground('#F8FAFC').setFontColor('#334155').setFontSize(9);

    sheet.getRange('A3:I3').setValues([[
      'Monthly Salary', 'Total Paid', 'Remaining Due', 'Installments', 'bKash', 'Nagad', 'Rocket', 'Bank', 'Cash'
    ]]).setBackground('#ECFDF5').setFontColor('#065F46').setFontWeight('bold').setFontSize(9);

    sheet.getRange('A4').setValue(monthlySalary);
    sheet.getRange('B4:I4').setFormulas([[
      '=SUM(D7:D)',
      '=IF(A4>0,MAX(0,A4-B4),0)',
      '=COUNTA(A7:A)',
      '=SUMIF(E7:E,"bKash",D7:D)',
      '=SUMIF(E7:E,"Nagad",D7:D)',
      '=SUMIF(E7:E,"Rocket",D7:D)',
      '=SUMIF(E7:E,"Bank",D7:D)',
      '=SUMIF(E7:E,"Cash",D7:D)'
    ]]);
    sheet.getRange('A4:I4').setBackground('#FFFFFF').setFontWeight('bold').setFontSize(11);

    sheet.getRange('A6:I6').setValues([[
      'Payment ID', 'Payment Date', 'Salary Month', 'Amount (BDT)', 'Method', 'Account / Number', 'TrxID / Ref', 'Note', 'Recorded By'
    ]]).setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(10);

    sheet.setFrozenRows(6);
    sheet.setColumnWidths(1, 9, 130);
  } else {
    if (monthlySalary > 0) {
      sheet.getRange('A4').setValue(monthlySalary);
    }
    sheet.getRange('I2').setValue(
      'Updated: ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd')
    );
  }
  return sheet;
}

function upsertPersonalSalaryRow_(sheet, rowValues, paymentId, action) {
  var targetId = String(paymentId || '').trim();
  var lastRow = sheet.getLastRow();
  var matchIndex = -1;
  if (targetId && lastRow >= 7) {
    var existingIds = sheet.getRange(7, 1, lastRow - 6, 1).getValues();
    for (var i = 0; i < existingIds.length; i++) {
      if (String(existingIds[i][0] || '').trim() === targetId) {
        matchIndex = 7 + i;
        break;
      }
    }
  }
  if (action === 'delete') {
    if (matchIndex >= 7) {
      sheet.deleteRow(matchIndex);
    }
    return { deleted: matchIndex >= 7 };
  }
  if (matchIndex >= 7) {
    sheet.getRange(matchIndex, 1, 1, rowValues.length).setValues([rowValues]);
    return { updated: true };
  }
  sheet.appendRow(rowValues);
  return { created: true };
}

function appendUniqueDateRow_(sheet, row) {
  var lastRow = sheet.getLastRow();
  var targetDate = String(row.date || '').trim();
  if (!targetDate) return false;
  if (lastRow >= 7) {
    var existingDates = sheet.getRange(7, 1, lastRow - 6, 1).getValues();
    for (var i = 0; i < existingDates.length; i++) {
      if (formatDateCell_(existingDates[i][0]) === targetDate) {
        return false; // Duplicate date blocked for this employee tab
      }
    }
  }
  sheet.appendRow([
    targetDate,
    row.status || '',
    row.check_in || '',
    row.check_out || '',
    Number(row.working_hours || 0),
    Number(row.overtime_hours || 0),
    row.note || ''
  ]);
  return true;
}

function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var data = JSON.parse(e.postData.contents);

  if (data.type === 'employee') {
    var empSheet = ss.getSheetByName('Employees') || ss.insertSheet('Employees');
    if (empSheet.getLastRow() === 0) {
      empSheet.appendRow(['ID', 'Name', 'Father Name', 'Mother Name', 'NID', 'Role', 'Department', 'Phone', 'Email', 'Salary (BDT)', 'Status']);
    }
    empSheet.appendRow([data.id, data.name, data.father_name, data.mother_name, data.nid, data.role, data.department, data.phone, data.email, data.salary, data.status]);
    ensureEmployeeTab_(ss, data);
    ensureEmployeeSalaryTab_(ss, data);
  } else if (data.type === 'employee_sheet_init') {
    var empTab = ensureEmployeeTab_(ss, data);
    var recs = data.records || [];
    for (var r = 0; r < recs.length; r++) {
      appendUniqueDateRow_(empTab, recs[r]);
    }
  } else if (data.type === 'employee_salary_sheet_init') {
    var empSalTab = ensureEmployeeSalaryTab_(ss, data);
    var pays = data.payments || [];
    for (var p = 0; p < pays.length; p++) {
      var pay = pays[p];
      var payRow = [
        pay.id, pay.payment_date, pay.salary_month, Number(pay.amount || 0),
        pay.method, pay.account_number || '', pay.transaction_id || '', pay.note || '', pay.recorded_by || ''
      ];
      upsertPersonalSalaryRow_(empSalTab, payRow, pay.id, 'create');
    }
  } else if (data.type === 'attendance') {
    // 1. Update main Attendance sheet (1 entry per employee per day)
    var attSheet = ss.getSheetByName('Attendance') || ss.insertSheet('Attendance');
    if (attSheet.getLastRow() === 0) {
      attSheet.appendRow(['Date', 'Employee Name', 'Status', 'Check In', 'Check Out', 'Working Hours', 'Note']);
    }
    var values = attSheet.getDataRange().getValues();
    var alreadyInMain = false;
    for (var i = 1; i < values.length; i++) {
      var rowDate = formatDateCell_(values[i][0]);
      var rowName = String(values[i][1]).trim();
      if (rowDate === String(data.date).trim() && rowName === String(data.employee_name).trim()) {
        alreadyInMain = true;
        break;
      }
    }
    if (!alreadyInMain) {
      attSheet.appendRow([data.date, data.employee_name, data.status, data.check_in, data.check_out, data.working_hours, data.note]);
    }

    // 2. Also log to this employee's individual tab (duplicate date blocked)
    var personalTab = ensureEmployeeTab_(ss, data);
    appendUniqueDateRow_(personalTab, data);
  } else if (data.type === 'application_notification') {
    var appSheet = ss.getSheetByName('Applications') || ss.insertSheet('Applications');
    if (appSheet.getLastRow() === 0) {
      appSheet.appendRow(['Ref No', 'Employee', 'Role', 'Department', 'Type', 'Leave Type', 'From', 'To', 'Days', 'Subject', 'Status', 'WhatsApp Number', 'WhatsApp Link']);
    }
    appSheet.appendRow([
      data.reference_no, data.employee_name, data.role, data.department,
      data.application_type, data.leave_subtype, data.from_date, data.to_date,
      data.total_days, data.subject, data.status, data.whatsapp_number, data.whatsapp_url
    ]);
  } else if (data.type === 'salary_payment') {
    var salSheet = ss.getSheetByName('Salary Payments') || ss.insertSheet('Salary Payments');
    if (salSheet.getLastRow() === 0) {
      salSheet.appendRow(['Payment ID', 'Payment Date', 'Salary Month', 'Employee ID', 'Employee Name', 'Amount (BDT)', 'Method', 'Account / Number', 'TrxID / Ref', 'Note', 'Recorded By']);
    }
    var salValues = salSheet.getDataRange().getValues();
    var targetId = String(data.id || '').trim();
    var action = String(data.action || 'create').trim().toLowerCase();
    var incomingTrx = String(data.transaction_id || '').trim().replace(/\\s+/g, '').toLowerCase();
    var existingRowIndex = -1;

    for (var s = 1; s < salValues.length; s++) {
      var rowPayId = String(salValues[s][0] || '').trim();
      if (targetId && rowPayId === targetId) {
        existingRowIndex = s;
        break;
      }
    }

    if (action === 'delete') {
      if (existingRowIndex >= 1) {
        salSheet.deleteRow(existingRowIndex + 1);
      }
      var delTab = ensureEmployeeSalaryTab_(ss, data);
      upsertPersonalSalaryRow_(delTab, [], targetId, 'delete');
      return ContentService
        .createTextOutput(JSON.stringify({ ok: true, deleted: existingRowIndex >= 1 }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // Block duplicate non-empty TrxID / Ref across different payment rows before mutating either tab
    if (incomingTrx) {
      for (var t = 1; t < salValues.length; t++) {
        if (t === existingRowIndex) continue;
        var existingTrx = String(salValues[t][8] || '').trim().replace(/\\s+/g, '').toLowerCase();
        if (existingTrx && existingTrx === incomingTrx) {
          return ContentService
            .createTextOutput(JSON.stringify({
              ok: false,
              duplicate: true,
              message: 'Duplicate Transaction ID already exists.'
            }))
            .setMimeType(ContentService.MimeType.JSON);
        }
      }
    }

    var salRow = [
      data.id, data.payment_date, data.salary_month, data.employee_id, data.employee_name,
      Number(data.amount || 0), data.method, data.account_number, data.transaction_id, data.note, data.recorded_by
    ];
    var personalSalRow = [
      data.id, data.payment_date, data.salary_month, Number(data.amount || 0),
      data.method, data.account_number, data.transaction_id, data.note, data.recorded_by
    ];

    // Always mirror to this employee's dedicated "<Name> - Salary" tab
    var personalSalTab = ensureEmployeeSalaryTab_(ss, data);
    upsertPersonalSalaryRow_(personalSalTab, personalSalRow, targetId, action);

    if (existingRowIndex >= 1) {
      // In-place update so editing a payment never creates a duplicate row
      salSheet.getRange(existingRowIndex + 1, 1, 1, salRow.length).setValues([salRow]);
      return ContentService
        .createTextOutput(JSON.stringify({ ok: true, updated: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    salSheet.appendRow(salRow);
    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, created: true }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  return ContentService
    .createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}`;
