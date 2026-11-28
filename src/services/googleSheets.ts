import { AttendanceRecord, Employee, IntegrationConfig } from '../types';
import { getIntegrationConfig, isGoogleSheetsConfigured, markGoogleSheetsSynced } from './integrations';

export interface EmployeeWebhookPayload {
  type: 'employee';
  id: string;
  name: string;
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
}

export function buildEmployeeWebhookPayload(emp: Employee): EmployeeWebhookPayload {
  return {
    type: 'employee',
    id: emp.id,
    name: emp.name,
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
  employeeName: string
): AttendanceWebhookPayload {
  return {
    type: 'attendance',
    date: record.date,
    employee_name: employeeName,
    status: record.status,
    check_in: record.checkInTime || '',
    check_out: record.checkOutTime || '',
    working_hours: Number(record.workingHours ?? 0),
    note: record.notes || '',
  };
}

export async function postToGoogleSheetsWebhook(
  webhookUrl: string,
  payload: EmployeeWebhookPayload | AttendanceWebhookPayload | { type: 'ping' }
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

export async function syncAttendanceBatchToGoogleSheets(
  records: AttendanceRecord[],
  employees: Employee[],
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ syncedCount: number; failedCount: number; error?: string }> {
  if (!isGoogleSheetsConfigured(config) || records.length === 0) {
    return { syncedCount: 0, failedCount: 0 };
  }

  const empNameById = new Map(employees.map((e) => [e.id, e.name]));
  let syncedCount = 0;
  let failedCount = 0;
  let lastError: string | undefined;

  for (const record of records) {
    const name = empNameById.get(record.employeeId) || 'Employee';
    const payload = buildAttendanceWebhookPayload(record, name);
    const res = await postToGoogleSheetsWebhook(config.googleSheetsWebhookUrl, payload);
    if (res.ok) {
      syncedCount++;
    } else {
      failedCount++;
      lastError = res.error;
    }
  }

  if (syncedCount > 0) {
    markGoogleSheetsSynced();
  }

  return { syncedCount, failedCount, error: lastError };
}

export const GOOGLE_APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var data = JSON.parse(e.postData.contents);

  if (data.type === 'employee') {
    var empSheet = ss.getSheetByName('Employees') || ss.insertSheet('Employees');
    if (empSheet.getLastRow() === 0) {
      empSheet.appendRow(['ID', 'Name', 'Role', 'Department', 'Phone', 'Email', 'Salary (BDT)', 'Status']);
    }
    empSheet.appendRow([data.id, data.name, data.role, data.department, data.phone, data.email, data.salary, data.status]);
  } else if (data.type === 'attendance') {
    var attSheet = ss.getSheetByName('Attendance') || ss.insertSheet('Attendance');
    if (attSheet.getLastRow() === 0) {
      attSheet.appendRow(['Date', 'Employee Name', 'Status', 'Check In', 'Check Out', 'Working Hours', 'Note']);
    }
    attSheet.appendRow([data.date, data.employee_name, data.status, data.check_in, data.check_out, data.working_hours, data.note]);
  }

  return ContentService
    .createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}`;
