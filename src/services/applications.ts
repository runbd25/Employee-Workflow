import { EmployeeApplication, IntegrationConfig } from '../types';
import {
  getSupabaseClient,
  isMissingTableError,
  formatSupabaseError,
} from './supabaseClient';
import { getIntegrationConfig, isSupabaseConfigured } from './integrations';

export const APPLICATIONS_STORAGE_KEY = 'workforce_applications_v1';

interface SupabaseApplicationRow {
  id: string;
  reference_no: string;
  employee_id: string;
  employee_name: string;
  employee_role: string;
  employee_department: string;
  employee_email?: string | null;
  employee_phone?: string | null;
  type: string;
  leave_subtype?: string | null;
  language: string;
  subject: string;
  body: string;
  from_date: string;
  to_date: string;
  total_days: number;
  handover_note?: string | null;
  emergency_contact?: string | null;
  status: string;
  admin_note?: string | null;
  submitted_at: string;
  reviewed_at?: string | null;
  reviewed_by?: string | null;
}

function mapRowToApplication(row: SupabaseApplicationRow): EmployeeApplication {
  const validStatus =
    row.status === 'Approved' || row.status === 'Rejected' ? row.status : 'Pending';
  const validType =
    row.type === 'late_explanation' ||
    row.type === 'work_from_home' ||
    row.type === 'early_departure' ||
    row.type === 'general'
      ? row.type
      : 'leave';
  const validLanguage = row.language === 'en' ? 'en' : 'bn';
  const validSubtype =
    row.leave_subtype === 'Casual' ||
    row.leave_subtype === 'Sick' ||
    row.leave_subtype === 'Annual' ||
    row.leave_subtype === 'Emergency' ||
    row.leave_subtype === 'Unpaid'
      ? row.leave_subtype
      : undefined;

  return {
    id: row.id,
    referenceNo: row.reference_no,
    employeeId: row.employee_id,
    employeeName: row.employee_name,
    employeeRole: row.employee_role || '',
    employeeDepartment: row.employee_department || '',
    employeeEmail: row.employee_email || '',
    employeePhone: row.employee_phone || '',
    type: validType,
    leaveSubtype: validType === 'leave' ? (validSubtype || 'Casual') : undefined,
    language: validLanguage,
    subject: row.subject,
    body: row.body,
    fromDate: row.from_date,
    toDate: row.to_date,
    totalDays: Number(row.total_days) || 1,
    handoverNote: row.handover_note || '',
    emergencyContact: row.emergency_contact || '',
    status: validStatus,
    adminNote: row.admin_note || '',
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at || undefined,
    reviewedBy: row.reviewed_by || undefined,
  };
}

function mapApplicationToRow(app: EmployeeApplication): SupabaseApplicationRow {
  return {
    id: app.id,
    reference_no: app.referenceNo,
    employee_id: app.employeeId,
    employee_name: app.employeeName,
    employee_role: app.employeeRole,
    employee_department: app.employeeDepartment,
    employee_email: app.employeeEmail || '',
    employee_phone: app.employeePhone || '',
    type: app.type,
    leave_subtype: app.type === 'leave' ? (app.leaveSubtype || 'Casual') : null,
    language: app.language,
    subject: app.subject,
    body: app.body,
    from_date: app.fromDate,
    to_date: app.toDate,
    total_days: app.totalDays,
    handover_note: app.handoverNote || '',
    emergency_contact: app.emergencyContact || '',
    status: app.status,
    admin_note: app.adminNote || '',
    submitted_at: app.submittedAt,
    reviewed_at: app.reviewedAt || null,
    reviewed_by: app.reviewedBy || null,
  };
}

export function getLocalApplications(): EmployeeApplication[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(APPLICATIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as EmployeeApplication[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalApplications(apps: EmployeeApplication[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(APPLICATIONS_STORAGE_KEY, JSON.stringify(apps));
  } catch {
    // Ignore quota errors
  }
}

export const APPLICATIONS_TABLE_SQL = `-- Optional: run in Supabase SQL Editor to sync employee applications across devices
CREATE TABLE IF NOT EXISTS employee_applications (
  id TEXT PRIMARY KEY,
  reference_no TEXT NOT NULL,
  employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  employee_name TEXT NOT NULL,
  employee_role TEXT DEFAULT '',
  employee_department TEXT DEFAULT '',
  employee_email TEXT DEFAULT '',
  employee_phone TEXT DEFAULT '',
  type TEXT NOT NULL,
  leave_subtype TEXT,
  language TEXT DEFAULT 'bn',
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  from_date DATE NOT NULL,
  to_date DATE NOT NULL,
  total_days INTEGER DEFAULT 1,
  handover_note TEXT DEFAULT '',
  emergency_contact TEXT DEFAULT '',
  status TEXT DEFAULT 'Pending',
  admin_note TEXT DEFAULT '',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT
);

GRANT ALL ON TABLE employee_applications TO anon, authenticated;
ALTER TABLE employee_applications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all applications access" ON employee_applications;
CREATE POLICY "Allow all applications access" ON employee_applications FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);`;

let cachedMissingTableUrl: string | null = null;

function getMissingTableSignature(config: IntegrationConfig): string {
  return (config.supabaseUrl || '').trim().toLowerCase();
}

export async function fetchApplications(
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ applications: EmployeeApplication[]; source: 'supabase' | 'local' }> {
  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  const sig = getMissingTableSignature(config);
  if (!client || (sig && cachedMissingTableUrl === sig)) {
    return { applications: getLocalApplications(), source: 'local' };
  }

  const { data, error, status } = await client
    .from('employee_applications')
    .select('*')
    .order('submitted_at', { ascending: false });

  if (error) {
    if (isMissingTableError(error, status)) {
      cachedMissingTableUrl = sig;
      return { applications: getLocalApplications(), source: 'local' };
    }
    throw new Error(formatSupabaseError(error, status, 'Failed to fetch applications.'));
  }

  cachedMissingTableUrl = null;
  const mapped = ((data as SupabaseApplicationRow[] | null) || []).map(mapRowToApplication);
  saveLocalApplications(mapped);
  return { applications: mapped, source: 'supabase' };
}

export async function upsertApplication(
  application: EmployeeApplication,
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ application: EmployeeApplication; source: 'supabase' | 'local' }> {
  const localExisting = getLocalApplications();
  const nextLocal = [
    application,
    ...localExisting.filter((item) => item.id !== application.id),
  ];

  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  const sig = getMissingTableSignature(config);
  if (!client || (sig && cachedMissingTableUrl === sig)) {
    saveLocalApplications(nextLocal);
    return { application, source: 'local' };
  }

  const { data, error, status } = await client
    .from('employee_applications')
    .upsert(mapApplicationToRow(application), { onConflict: 'id' })
    .select('*')
    .single();

  if (error) {
    if (isMissingTableError(error, status)) {
      cachedMissingTableUrl = sig;
      saveLocalApplications(nextLocal);
      return { application, source: 'local' };
    }
    throw new Error(formatSupabaseError(error, status, 'Failed to save application.'));
  }

  cachedMissingTableUrl = null;
  const saved = data ? mapRowToApplication(data as SupabaseApplicationRow) : application;
  saveLocalApplications([
    saved,
    ...localExisting.filter((item) => item.id !== saved.id),
  ]);
  return { application: saved, source: 'supabase' };
}

export async function deleteApplication(
  applicationId: string,
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ source: 'supabase' | 'local' }> {
  const nextLocal = getLocalApplications().filter((item) => item.id !== applicationId);
  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  const sig = getMissingTableSignature(config);
  if (!client || (sig && cachedMissingTableUrl === sig)) {
    saveLocalApplications(nextLocal);
    return { source: 'local' };
  }

  const { error, status } = await client
    .from('employee_applications')
    .delete()
    .eq('id', applicationId);

  if (error) {
    if (isMissingTableError(error, status)) {
      cachedMissingTableUrl = sig;
      saveLocalApplications(nextLocal);
      return { source: 'local' };
    }
    throw new Error(formatSupabaseError(error, status, 'Failed to delete application.'));
  }

  cachedMissingTableUrl = null;
  saveLocalApplications(nextLocal);
  return { source: 'supabase' };
}
