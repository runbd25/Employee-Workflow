import { CompanySettings, Department, IntegrationConfig } from '../types';
import { getIntegrationConfig, isSupabaseConfigured } from './integrations';
import {
  formatSupabaseError,
  getSupabaseClient,
  isMissingTableError,
  isRlsPermissionError,
} from './supabaseClient';
import {
  OFFER_LETTERS_STORAGE_KEY,
  OfferLetterCustomOverrides,
  saveOfferOverrides,
} from '../utils/offerLetterUtils';
import { getCompanySettings, getDepartments, saveCompanySettings, saveDepartments } from './storage';
import { INITIAL_SETTINGS } from '../data/initialData';

export const DEPARTMENTS_TABLE_SQL = `-- Cross-device Department Management table
CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  head TEXT DEFAULT 'Department Lead',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

GRANT ALL ON TABLE departments TO anon, authenticated;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all departments access" ON departments;
CREATE POLICY "Allow all departments access" ON departments FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);`;

export const COMPANY_SETTINGS_TABLE_SQL = `-- Cross-device Company Settings & Schedule table
CREATE TABLE IF NOT EXISTS company_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  company_name TEXT NOT NULL DEFAULT 'RunBD',
  public_portal_url TEXT DEFAULT 'https://staff.runbd.org',
  application_whatsapp_number TEXT DEFAULT '+8801911334428',
  work_start_time TEXT NOT NULL DEFAULT '10:00',
  work_end_time TEXT NOT NULL DEFAULT '19:00',
  late_grace_minutes NUMERIC DEFAULT 0,
  currency TEXT DEFAULT 'BDT (৳)',
  timezone TEXT DEFAULT 'Asia/Dhaka (BST)',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

GRANT ALL ON TABLE company_settings TO anon, authenticated;
ALTER TABLE company_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all company_settings access" ON company_settings;
CREATE POLICY "Allow all company_settings access" ON company_settings FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);`;

export const OFFER_LETTERS_TABLE_SQL = `-- Cross-device Offer Letters & Custom Terms table
CREATE TABLE IF NOT EXISTS offer_letters (
  employee_id TEXT PRIMARY KEY REFERENCES employees(id) ON DELETE CASCADE,
  overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

GRANT ALL ON TABLE offer_letters TO anon, authenticated;
ALTER TABLE offer_letters ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all offer_letters access" ON offer_letters;
CREATE POLICY "Allow all offer_letters access" ON offer_letters FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);`;

export const WORKSPACE_SYNC_SQL = `${DEPARTMENTS_TABLE_SQL}\n\n${COMPANY_SETTINGS_TABLE_SQL}\n\n${OFFER_LETTERS_TABLE_SQL}`;

export interface WorkspaceTableStatus {
  departments: boolean;
  companySettings: boolean;
  offerLetters: boolean;
  applications: boolean;
  salaryPayments: boolean;
  employees: boolean;
  attendance: boolean;
}

const missingTableCache = new Set<string>();

function tableCacheKey(config: IntegrationConfig, table: string): string {
  return `${(config.supabaseUrl || '').trim().toLowerCase()}::${table}`;
}

export function clearWorkspaceSyncMissingCache(): void {
  missingTableCache.clear();
}

export async function probeWorkspaceTableStatuses(
  config: IntegrationConfig = getIntegrationConfig()
): Promise<WorkspaceTableStatus> {
  const empty: WorkspaceTableStatus = {
    employees: false,
    attendance: false,
    departments: false,
    companySettings: false,
    offerLetters: false,
    applications: false,
    salaryPayments: false,
  };
  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  if (!client) return empty;

  const check = async (table: string): Promise<boolean> => {
    const { error, status } = await client.from(table).select('*').limit(1);
    const ok = !error && status >= 200 && status < 300;
    const key = tableCacheKey(config, table);
    if (ok) {
      missingTableCache.delete(key);
    } else if (isMissingTableError(error, status) || isRlsPermissionError(error, status)) {
      missingTableCache.add(key);
    }
    return ok;
  };

  const [
    employees,
    attendance,
    departments,
    companySettings,
    offerLetters,
    applications,
    salaryPayments,
  ] = await Promise.all([
    check('employees'),
    check('attendance'),
    check('departments'),
    check('company_settings'),
    check('offer_letters'),
    check('employee_applications'),
    check('salary_payments'),
  ]);

  return {
    employees,
    attendance,
    departments,
    companySettings,
    offerLetters,
    applications,
    salaryPayments,
  };
}

interface SupabaseDepartmentRow {
  id: string;
  name: string;
  description?: string | null;
  head?: string | null;
}

export async function fetchDepartmentsFromSupabase(
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ departments: Department[]; source: 'supabase' | 'local'; missingTable?: boolean }> {
  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  const cacheKey = tableCacheKey(config, 'departments');
  if (!client || missingTableCache.has(cacheKey)) {
    return {
      departments: getDepartments(),
      source: 'local',
      missingTable: Boolean(client && missingTableCache.has(cacheKey)),
    };
  }

  const { data, error, status } = await client
    .from('departments')
    .select('id, name, description, head')
    .order('name', { ascending: true });

  if (error) {
    if (isMissingTableError(error, status) || isRlsPermissionError(error, status)) {
      missingTableCache.add(cacheKey);
      return { departments: getDepartments(), source: 'local', missingTable: true };
    }
    throw new Error(formatSupabaseError(error, status, 'Failed to fetch departments.'));
  }

  const rows = (data as unknown as SupabaseDepartmentRow[] | null) || [];
  if (rows.length === 0) {
    return { departments: getDepartments(), source: 'supabase' };
  }

  const mapped: Department[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description || '',
    head: row.head || 'Department Lead',
  }));
  saveDepartments(mapped);
  return { departments: mapped, source: 'supabase' };
}

export async function upsertDepartmentToSupabase(
  dept: Department,
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ source: 'supabase' | 'local'; missingTable?: boolean }> {
  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  const cacheKey = tableCacheKey(config, 'departments');
  if (!client || missingTableCache.has(cacheKey)) {
    return { source: 'local', missingTable: Boolean(client && missingTableCache.has(cacheKey)) };
  }

  const { error, status } = await client.from('departments').upsert(
    {
      id: dept.id,
      name: dept.name.trim(),
      description: (dept.description || '').trim(),
      head: (dept.head || 'Department Lead').trim(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (error) {
    if (isMissingTableError(error, status) || isRlsPermissionError(error, status)) {
      missingTableCache.add(cacheKey);
      return { source: 'local', missingTable: true };
    }
    throw new Error(formatSupabaseError(error, status, 'Failed to save department to Supabase.'));
  }

  return { source: 'supabase' };
}

export async function syncAllDepartmentsToSupabase(
  depts: Department[],
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ source: 'supabase' | 'local'; count: number; missingTable?: boolean }> {
  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  const cacheKey = tableCacheKey(config, 'departments');
  if (!client || depts.length === 0) {
    return { source: 'local', count: 0, missingTable: missingTableCache.has(cacheKey) };
  }

  const payload = depts.map((dept) => ({
    id: dept.id,
    name: dept.name.trim(),
    description: (dept.description || '').trim(),
    head: (dept.head || 'Department Lead').trim(),
    updated_at: new Date().toISOString(),
  }));

  const { error, status } = await client
    .from('departments')
    .upsert(payload, { onConflict: 'id' });

  if (error) {
    if (isMissingTableError(error, status) || isRlsPermissionError(error, status)) {
      missingTableCache.add(cacheKey);
      return { source: 'local', count: 0, missingTable: true };
    }
    throw new Error(formatSupabaseError(error, status, 'Failed to sync departments to Supabase.'));
  }

  missingTableCache.delete(cacheKey);
  return { source: 'supabase', count: payload.length };
}

export async function deleteDepartmentFromSupabase(
  deptId: string,
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ source: 'supabase' | 'local'; missingTable?: boolean }> {
  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  const cacheKey = tableCacheKey(config, 'departments');
  if (!client || missingTableCache.has(cacheKey)) {
    return { source: 'local', missingTable: Boolean(client && missingTableCache.has(cacheKey)) };
  }

  const { error, status } = await client.from('departments').delete().eq('id', deptId);
  if (error) {
    if (isMissingTableError(error, status) || isRlsPermissionError(error, status)) {
      missingTableCache.add(cacheKey);
      return { source: 'local', missingTable: true };
    }
    throw new Error(formatSupabaseError(error, status, 'Failed to delete department from Supabase.'));
  }
  return { source: 'supabase' };
}

interface SupabaseCompanySettingsRow {
  id: string;
  company_name?: string | null;
  public_portal_url?: string | null;
  application_whatsapp_number?: string | null;
  work_start_time?: string | null;
  work_end_time?: string | null;
  late_grace_minutes?: number | null;
  currency?: string | null;
  timezone?: string | null;
}

export async function fetchCompanySettingsFromSupabase(
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ settings: CompanySettings; source: 'supabase' | 'local'; missingTable?: boolean }> {
  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  const cacheKey = tableCacheKey(config, 'company_settings');
  if (!client || missingTableCache.has(cacheKey)) {
    return {
      settings: getCompanySettings(),
      source: 'local',
      missingTable: Boolean(client && missingTableCache.has(cacheKey)),
    };
  }

  const { data, error, status } = await client
    .from('company_settings')
    .select(
      'id, company_name, public_portal_url, application_whatsapp_number, work_start_time, work_end_time, late_grace_minutes, currency, timezone'
    )
    .eq('id', 'default')
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error, status) || isRlsPermissionError(error, status)) {
      missingTableCache.add(cacheKey);
      return { settings: getCompanySettings(), source: 'local', missingTable: true };
    }
    throw new Error(formatSupabaseError(error, status, 'Failed to fetch company settings.'));
  }

  if (!data) {
    return { settings: getCompanySettings(), source: 'supabase' };
  }

  const row = data as unknown as SupabaseCompanySettingsRow;
  const merged: CompanySettings = {
    companyName: (row.company_name || '').trim() || INITIAL_SETTINGS.companyName,
    publicPortalUrl: (row.public_portal_url || '').trim() || INITIAL_SETTINGS.publicPortalUrl,
    applicationWhatsAppNumber:
      (row.application_whatsapp_number || '').trim() || INITIAL_SETTINGS.applicationWhatsAppNumber,
    workStartTime: (row.work_start_time || '').trim() || INITIAL_SETTINGS.workStartTime,
    workEndTime: (row.work_end_time || '').trim() || INITIAL_SETTINGS.workEndTime,
    lateGraceMinutes: Math.max(0, Number(row.late_grace_minutes) || 0),
    currency: (row.currency || '').trim() || INITIAL_SETTINGS.currency,
    timezone: (row.timezone || '').trim() || INITIAL_SETTINGS.timezone,
  };
  saveCompanySettings(merged);
  return { settings: merged, source: 'supabase' };
}

export async function upsertCompanySettingsToSupabase(
  settings: CompanySettings,
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ source: 'supabase' | 'local'; missingTable?: boolean }> {
  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  const cacheKey = tableCacheKey(config, 'company_settings');
  if (!client || missingTableCache.has(cacheKey)) {
    return { source: 'local', missingTable: Boolean(client && missingTableCache.has(cacheKey)) };
  }

  const { error, status } = await client.from('company_settings').upsert(
    {
      id: 'default',
      company_name: settings.companyName.trim() || INITIAL_SETTINGS.companyName,
      public_portal_url: (settings.publicPortalUrl || '').trim() || INITIAL_SETTINGS.publicPortalUrl,
      application_whatsapp_number:
        (settings.applicationWhatsAppNumber || '').trim() ||
        INITIAL_SETTINGS.applicationWhatsAppNumber,
      work_start_time: settings.workStartTime || INITIAL_SETTINGS.workStartTime,
      work_end_time: settings.workEndTime || INITIAL_SETTINGS.workEndTime,
      late_grace_minutes: Math.max(0, Number(settings.lateGraceMinutes) || 0),
      currency: settings.currency || INITIAL_SETTINGS.currency,
      timezone: settings.timezone || INITIAL_SETTINGS.timezone,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (error) {
    if (isMissingTableError(error, status) || isRlsPermissionError(error, status)) {
      missingTableCache.add(cacheKey);
      return { source: 'local', missingTable: true };
    }
    throw new Error(formatSupabaseError(error, status, 'Failed to save company settings to Supabase.'));
  }

  missingTableCache.delete(cacheKey);
  return { source: 'supabase' };
}

export function readAllLocalOfferOverrides(): Record<string, OfferLetterCustomOverrides> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(OFFER_LETTERS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, OfferLetterCustomOverrides>)
      : {};
  } catch {
    return {};
  }
}

export async function fetchOfferLettersFromSupabase(
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ source: 'supabase' | 'local'; count: number; missingTable?: boolean }> {
  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  const cacheKey = tableCacheKey(config, 'offer_letters');
  if (!client || missingTableCache.has(cacheKey)) {
    return { source: 'local', count: 0, missingTable: Boolean(client && missingTableCache.has(cacheKey)) };
  }

  const { data, error, status } = await client
    .from('offer_letters')
    .select('employee_id, overrides');

  if (error) {
    if (isMissingTableError(error, status) || isRlsPermissionError(error, status)) {
      missingTableCache.add(cacheKey);
      return { source: 'local', count: 0, missingTable: true };
    }
    return { source: 'local', count: 0 };
  }

  const rows = (data as unknown as Array<{ employee_id: string; overrides: OfferLetterCustomOverrides }> | null) || [];
  rows.forEach((row) => {
    if (row.employee_id && row.overrides && typeof row.overrides === 'object') {
      saveOfferOverrides(row.employee_id, row.overrides);
    }
  });
  return { source: 'supabase', count: rows.length };
}

export async function upsertOfferLetterToSupabase(
  employeeId: string,
  overrides: OfferLetterCustomOverrides,
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ source: 'supabase' | 'local'; missingTable?: boolean }> {
  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  const cacheKey = tableCacheKey(config, 'offer_letters');
  if (!client || !employeeId || missingTableCache.has(cacheKey)) {
    return { source: 'local', missingTable: Boolean(client && missingTableCache.has(cacheKey)) };
  }

  const { error, status } = await client.from('offer_letters').upsert(
    {
      employee_id: employeeId,
      overrides,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'employee_id' }
  );

  if (error) {
    if (isMissingTableError(error, status) || isRlsPermissionError(error, status)) {
      missingTableCache.add(cacheKey);
      return { source: 'local', missingTable: true };
    }
    return { source: 'local' };
  }

  missingTableCache.delete(cacheKey);
  return { source: 'supabase' };
}

export async function syncAllLocalOfferLettersToSupabase(
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ source: 'supabase' | 'local'; count: number; missingTable?: boolean }> {
  const all = readAllLocalOfferOverrides();
  const entries = Object.entries(all);
  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  const cacheKey = tableCacheKey(config, 'offer_letters');
  if (!client || entries.length === 0) {
    return { source: 'local', count: 0, missingTable: missingTableCache.has(cacheKey) };
  }

  const payload = entries.map(([employeeId, overrides]) => ({
    employee_id: employeeId,
    overrides,
    updated_at: new Date().toISOString(),
  }));

  const { error, status } = await client
    .from('offer_letters')
    .upsert(payload, { onConflict: 'employee_id' });

  if (error) {
    if (isMissingTableError(error, status) || isRlsPermissionError(error, status)) {
      missingTableCache.add(cacheKey);
      return { source: 'local', count: 0, missingTable: true };
    }
    return { source: 'local', count: 0 };
  }

  missingTableCache.delete(cacheKey);
  return { source: 'supabase', count: payload.length };
}
