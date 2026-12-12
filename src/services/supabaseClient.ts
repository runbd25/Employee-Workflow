import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AttendanceRecord, AttendanceStatus, Employee, EmploymentStatus, IntegrationConfig } from '../types';
import { getIntegrationConfig, isSupabaseConfigured } from './integrations';

export interface SupabaseEmployeeRow {
  id: string;
  name: string;
  father_name?: string | null;
  mother_name?: string | null;
  nid?: string | null;
  role: string;
  department: string;
  hired_date: string;
  email: string;
  phone: string;
  salary: number;
  address: string;
  status: string;
  photo_url: string;
}

export interface SupabaseAttendanceRow {
  id: string;
  employee_id: string;
  employee_name: string;
  date: string;
  status: string;
  check_in: string | null;
  check_out: string | null;
  working_hours: number | null;
  note: string | null;
}

export function mapRowToEmployee(row: SupabaseEmployeeRow): Employee {
  const validStatus: EmploymentStatus =
    row.status === 'Inactive' || row.status === 'On Leave' ? row.status : 'Active';
  return {
    id: row.id,
    name: row.name,
    fatherName: row.father_name || '',
    motherName: row.mother_name || '',
    nid: row.nid || '',
    role: row.role,
    department: row.department,
    hiredDate: row.hired_date,
    email: row.email,
    phone: row.phone || '',
    salary: Number(row.salary) || 0,
    address: row.address || '',
    status: validStatus,
    avatarUrl: row.photo_url || '',
  };
}

export function mapEmployeeToRow(emp: Employee): SupabaseEmployeeRow {
  return {
    id: emp.id,
    name: emp.name,
    father_name: emp.fatherName || '',
    mother_name: emp.motherName || '',
    nid: emp.nid || '',
    role: emp.role,
    department: emp.department,
    hired_date: emp.hiredDate,
    email: emp.email,
    phone: emp.phone,
    salary: Number(emp.salary) || 0,
    address: emp.address,
    status: emp.status,
    photo_url: emp.avatarUrl,
  };
}

export function mapRowToAttendance(row: SupabaseAttendanceRow): AttendanceRecord {
  const validStatus: AttendanceStatus =
    row.status === 'Late' || row.status === 'Absent' || row.status === 'Leave'
      ? row.status
      : 'Present';
  return {
    id: row.id,
    employeeId: row.employee_id,
    date: row.date,
    status: validStatus,
    checkInTime: row.check_in ?? undefined,
    checkOutTime: row.check_out ?? undefined,
    workingHours: row.working_hours !== null && row.working_hours !== undefined ? Number(row.working_hours) : 0,
    notes: row.note ?? '',
  };
}

export function mapAttendanceToRow(
  record: AttendanceRecord,
  employeeName: string
): SupabaseAttendanceRow {
  return {
    id: record.id || `att-${record.employeeId}-${record.date}`,
    employee_id: record.employeeId,
    employee_name: employeeName || 'Unknown Employee',
    date: record.date,
    status: record.status,
    check_in: record.checkInTime ?? null,
    check_out: record.checkOutTime ?? null,
    working_hours: record.workingHours ?? 0,
    note: record.notes ?? '',
  };
}

export function formatSupabaseError(
  error: { message?: string; details?: string; hint?: string; code?: string } | null | undefined,
  status?: number,
  fallback: string = 'Unknown Supabase error'
): string {
  if (!error) return status ? `HTTP ${status}: ${fallback}` : fallback;
  const parts = [error.message, error.details, error.hint].filter(
    (part): part is string => Boolean(part && part.trim())
  );
  if (parts.length > 0) {
    return error.code ? `${parts[0]} (${error.code})` : parts[0];
  }
  if (error.code) return `Error code ${error.code}`;
  if (status && status >= 400) return `HTTP ${status} (${fallback})`;
  return fallback;
}

export const FULL_EMPLOYEE_COLUMNS =
  'id, name, father_name, mother_name, nid, role, department, hired_date, email, phone, salary, address, status, photo_url';
export const BASE_EMPLOYEE_COLUMNS =
  'id, name, role, department, hired_date, email, phone, salary, address, status, photo_url';
export const CORE_EMPLOYEE_COLUMNS =
  'id, name, role, department, hired_date, email, phone, salary, address, status';

export function isMissingColumnError(
  error: { message?: string; details?: string; hint?: string; code?: string } | null | undefined,
  status?: number
): boolean {
  if (!error) return false;
  const code = (error.code || '').toUpperCase();
  const msg = `${error.message || ''} ${error.details || ''} ${error.hint || ''}`.toLowerCase();
  if (code === '42703' || code === 'PGRST204') return true;
  if (msg.includes('does not exist') && msg.includes('column')) return true;
  if (msg.includes('could not find') && msg.includes('column')) return true;
  if (status === 400 && msg.includes('column')) return true;
  return false;
}

export function buildLegacyEmployeeRow(
  row: SupabaseEmployeeRow,
  tier: 'base' | 'core'
): Partial<SupabaseEmployeeRow> {
  const { father_name: _f, mother_name: _m, nid: _n, photo_url, ...core } = row;
  if (tier === 'core') {
    return core;
  }
  return { ...core, photo_url };
}

export function isMissingTableError(
  error: { message?: string; code?: string } | null | undefined,
  status?: number
): boolean {
  if (status === 404) return true;
  if (!error) return false;
  const code = (error.code || '').toUpperCase();
  const msg = (error.message || '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
}

export function isRlsPermissionError(
  error: { message?: string; code?: string } | null | undefined,
  status?: number
): boolean {
  if (status === 401 || status === 403) return true;
  if (!error) return false;
  const code = (error.code || '').toUpperCase();
  const msg = (error.message || '').toLowerCase();
  return (
    code === '42501' ||
    msg.includes('permission denied') ||
    msg.includes('row-level security')
  );
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';
let cachedEmployeeTierIndex = 0;

function resetEmployeeTierIfSignatureChanged(signature: string) {
  if (cachedSignature !== signature) {
    cachedEmployeeTierIndex = 0;
  }
}

export function getSupabaseClient(
  config: IntegrationConfig = getIntegrationConfig()
): SupabaseClient | null {
  if (!isSupabaseConfigured(config)) {
    return null;
  }
  const signature = `${config.supabaseUrl}::${config.supabaseAnonKey}`;
  if (!cachedClient || cachedSignature !== signature) {
    resetEmployeeTierIfSignatureChanged(signature);
    cachedClient = createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: 'workforce-supabase-primary',
      },
    });
    cachedSignature = signature;
  }
  return cachedClient;
}

export async function fetchEmployeesFromSupabase(): Promise<Employee[]> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured.');
  }

  const columnTiers = [FULL_EMPLOYEE_COLUMNS, BASE_EMPLOYEE_COLUMNS, CORE_EMPLOYEE_COLUMNS];
  const startIndex = Math.min(cachedEmployeeTierIndex, columnTiers.length - 1);
  let lastError: { message?: string; details?: string; hint?: string; code?: string } | null = null;
  let lastStatus: number | undefined;

  for (let i = startIndex; i < columnTiers.length; i++) {
    const columns = columnTiers[i];
    const { data, error, status } = await client
      .from('employees')
      .select(columns)
      .order('hired_date', { ascending: false });

    if (!error) {
      cachedEmployeeTierIndex = i;
      return (data as unknown as SupabaseEmployeeRow[] | null)?.map(mapRowToEmployee) || [];
    }

    lastError = error;
    lastStatus = status;
    if (!isMissingColumnError(error, status)) {
      break;
    }
  }

  throw new Error(formatSupabaseError(lastError, lastStatus, 'Failed to fetch employees from Supabase.'));
}

export async function insertEmployeeToSupabase(employee: Employee): Promise<Employee> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured.');
  }
  const fullRow = mapEmployeeToRow(employee);
  const attempts: Array<{ row: Partial<SupabaseEmployeeRow>; columns: string }> = [
    { row: fullRow, columns: FULL_EMPLOYEE_COLUMNS },
    { row: buildLegacyEmployeeRow(fullRow, 'base'), columns: BASE_EMPLOYEE_COLUMNS },
    { row: buildLegacyEmployeeRow(fullRow, 'core'), columns: CORE_EMPLOYEE_COLUMNS },
  ];

  const startIndex = Math.min(cachedEmployeeTierIndex, attempts.length - 1);
  let lastError: { message?: string; details?: string; hint?: string; code?: string } | null = null;
  let lastStatus: number | undefined;

  for (let i = startIndex; i < attempts.length; i++) {
    const attempt = attempts[i];
    const { data, error, status } = await client
      .from('employees')
      .insert(attempt.row)
      .select(attempt.columns)
      .single();

    if (!error) {
      cachedEmployeeTierIndex = i;
      const insertedRow = Array.isArray(data) ? data[0] : data;
      return insertedRow ? mapRowToEmployee(insertedRow as unknown as SupabaseEmployeeRow) : employee;
    }

    lastError = error;
    lastStatus = status;
    if (!isMissingColumnError(error, status)) {
      break;
    }
  }

  throw new Error(formatSupabaseError(lastError, lastStatus, 'Failed to insert employee in Supabase.'));
}

export async function updateEmployeeInSupabase(employee: Employee): Promise<Employee> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured.');
  }
  const fullRow = mapEmployeeToRow(employee);
  const attempts: Array<{ row: Partial<SupabaseEmployeeRow>; columns: string }> = [
    { row: fullRow, columns: FULL_EMPLOYEE_COLUMNS },
    { row: buildLegacyEmployeeRow(fullRow, 'base'), columns: BASE_EMPLOYEE_COLUMNS },
    { row: buildLegacyEmployeeRow(fullRow, 'core'), columns: CORE_EMPLOYEE_COLUMNS },
  ];

  const startIndex = Math.min(cachedEmployeeTierIndex, attempts.length - 1);
  let lastError: { message?: string; details?: string; hint?: string; code?: string } | null = null;
  let lastStatus: number | undefined;

  for (let i = startIndex; i < attempts.length; i++) {
    const attempt = attempts[i];
    const { data, error, status } = await client
      .from('employees')
      .update(attempt.row)
      .eq('id', employee.id)
      .select(attempt.columns)
      .single();

    if (!error) {
      cachedEmployeeTierIndex = i;
      const updatedRow = Array.isArray(data) ? data[0] : data;
      return updatedRow ? mapRowToEmployee(updatedRow as unknown as SupabaseEmployeeRow) : employee;
    }

    lastError = error;
    lastStatus = status;
    if (!isMissingColumnError(error, status)) {
      break;
    }
  }

  throw new Error(formatSupabaseError(lastError, lastStatus, 'Failed to update employee in Supabase.'));
}

export async function deleteEmployeeFromSupabase(employeeId: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured.');
  }
  const { error } = await client.from('employees').delete().eq('id', employeeId);
  if (error) {
    throw new Error(error.message || 'Failed to delete employee from Supabase.');
  }
}

export async function fetchAttendanceFromSupabase(): Promise<AttendanceRecord[]> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured.');
  }
  const { data, error } = await client
    .from('attendance')
    .select('id, employee_id, employee_name, date, status, check_in, check_out, working_hours, note')
    .order('date', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Failed to fetch attendance from Supabase.');
  }
  return (data as SupabaseAttendanceRow[] | null)?.map(mapRowToAttendance) || [];
}

export async function upsertAttendanceInSupabase(
  records: AttendanceRecord[],
  employees: Employee[]
): Promise<AttendanceRecord[]> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured.');
  }
  if (records.length === 0) return [];

  const empNameById = new Map(employees.map((e) => [e.id, e.name]));
  const rows = records.map((rec) =>
    mapAttendanceToRow(rec, empNameById.get(rec.employeeId) || 'Employee')
  );

  // Upsert by composite (employee_id, date) as primary strategy
  const { data, error } = await client
    .from('attendance')
    .upsert(rows, { onConflict: 'employee_id,date' })
    .select('id, employee_id, employee_name, date, status, check_in, check_out, working_hours, note');

  if (!error) {
    return (data as SupabaseAttendanceRow[] | null)?.map(mapRowToAttendance) || records;
  }

  // Fallback if the user's Supabase table defines primary key on `id` without a unique constraint on (employee_id, date)
  if (error.code === '42P10' || error.message?.toLowerCase().includes('no unique or exclusion constraint')) {
    const { data: fallbackData, error: fallbackError } = await client
      .from('attendance')
      .upsert(rows, { onConflict: 'id' })
      .select('id, employee_id, employee_name, date, status, check_in, check_out, working_hours, note');

    if (fallbackError) {
      throw new Error(fallbackError.message || 'Failed to upsert attendance in Supabase.');
    }
    return (fallbackData as SupabaseAttendanceRow[] | null)?.map(mapRowToAttendance) || records;
  }

  throw new Error(error.message || 'Failed to upsert attendance in Supabase.');
}

export async function testSupabaseConnection(
  url: string,
  anonKey: string
): Promise<{ ok: boolean; message: string; needsSqlSetup?: boolean }> {
  if (!url.trim() || !anonKey.trim()) {
    return { ok: false, message: 'Enter both Supabase Project URL and Anon Public Key.' };
  }

  try {
    const tempClient = createClient(url.trim(), anonKey.trim(), {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: 'workforce-supabase-test',
      },
    });

    const empRes = await tempClient
      .from('employees')
      .select('id, name, role, department, hired_date, email, phone, salary, address, status, photo_url')
      .limit(1);

    if (empRes.error) {
      if (isMissingTableError(empRes.error, empRes.status)) {
        return {
          ok: false,
          needsSqlSetup: true,
          message:
            'Connected to Supabase, but the "employees" table was not found. Run the SQL Setup Guide below in your Supabase SQL Editor.',
        };
      }
      if (isRlsPermissionError(empRes.error, empRes.status)) {
        return {
          ok: false,
          needsSqlSetup: true,
          message:
            'Connected to Supabase, but Row Level Security (RLS) or table permissions blocked access to "employees" (401/42501). Run the GRANT & POLICY SQL from the Setup Guide below in your Supabase SQL Editor.',
        };
      }
      return {
        ok: false,
        message: `Supabase "employees" check failed: ${formatSupabaseError(empRes.error, empRes.status, 'Check URL, Anon Key, or RLS policy')}`,
      };
    }

    const attRes = await tempClient
      .from('attendance')
      .select('id, employee_id, employee_name, date, status, check_in, check_out, working_hours, note')
      .limit(1);

    if (attRes.error) {
      if (isMissingTableError(attRes.error, attRes.status)) {
        return {
          ok: false,
          needsSqlSetup: true,
          message:
            'Connected to "employees", but the "attendance" table was not found. Run the SQL Setup Guide below in your Supabase SQL Editor.',
        };
      }
      if (isRlsPermissionError(attRes.error, attRes.status)) {
        return {
          ok: false,
          needsSqlSetup: true,
          message:
            'Connected to "employees", but Row Level Security (RLS) or table permissions blocked access to "attendance" (401/42501). Run the GRANT & POLICY SQL from the Setup Guide below in your Supabase SQL Editor.',
        };
      }
      return {
        ok: false,
        message: `Supabase "attendance" check failed: ${formatSupabaseError(attRes.error, attRes.status, 'Check RLS policy or table columns')}`,
      };
    }

    return {
      ok: true,
      message: `Connected! Verified both "employees" and "attendance" tables in Supabase.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Unable to reach Supabase project.',
    };
  }
}

export const SUPABASE_SCHEMA_SQL = `-- Run this in your Supabase SQL Editor (safe to re-run on existing tables)
CREATE TABLE IF NOT EXISTS employees (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  father_name TEXT DEFAULT '',
  mother_name TEXT DEFAULT '',
  nid TEXT DEFAULT '',
  role TEXT NOT NULL,
  department TEXT NOT NULL,
  hired_date DATE NOT NULL,
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  salary NUMERIC DEFAULT 0,
  address TEXT DEFAULT '',
  status TEXT DEFAULT 'Active',
  photo_url TEXT DEFAULT ''
);

ALTER TABLE employees ADD COLUMN IF NOT EXISTS father_name TEXT DEFAULT '';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS mother_name TEXT DEFAULT '';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS nid TEXT DEFAULT '';

CREATE TABLE IF NOT EXISTS attendance (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  employee_name TEXT NOT NULL,
  date DATE NOT NULL,
  status TEXT NOT NULL,
  check_in TEXT,
  check_out TEXT,
  working_hours NUMERIC DEFAULT 0,
  note TEXT DEFAULT '',
  UNIQUE (employee_id, date)
);

-- Grant API permissions & configure RLS policies for the anon key
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE employees, attendance TO anon, authenticated;

ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all employees access" ON employees;
DROP POLICY IF EXISTS "Allow all attendance access" ON attendance;
CREATE POLICY "Allow all employees access" ON employees FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow all attendance access" ON attendance FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);`;
