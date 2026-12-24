import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  AttendanceRecord,
  AttendanceStatus,
  Employee,
  EmploymentStatus,
  IntegrationConfig,
  PaymentMethod,
} from '../types';
import { getIntegrationConfig, isSupabaseConfigured } from './integrations';
import { normalizePaymentMethod, PAYMENT_METHOD_ORDER } from '../utils/salaryUtils';
import {
  appendLocationTagToNote,
  extractLocationFromNote,
  getLocationFromAttendanceRecord,
  isValidLatLng,
  roundCoord,
  stripLocationTagFromNote,
} from '../utils/locationUtils';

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
  preferred_payment_method?: string | null;
  bkash_number?: string | null;
  nagad_number?: string | null;
  rocket_number?: string | null;
  bank_account?: string | null;
}

export interface EmployeePayoutCacheEntry {
  preferredPaymentMethod?: PaymentMethod;
  bkashNumber?: string;
  nagadNumber?: string;
  rocketNumber?: string;
  bankAccount?: string;
}

export const EMPLOYEE_PAYOUT_CACHE_KEY = 'workforce_employee_payout_methods_v1';

export function readEmployeePayoutCache(): Record<string, EmployeePayoutCacheEntry> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(EMPLOYEE_PAYOUT_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, EmployeePayoutCacheEntry>)
      : {};
  } catch {
    return {};
  }
}

export function writeEmployeePayoutCache(map: Record<string, EmployeePayoutCacheEntry>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(EMPLOYEE_PAYOUT_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function saveEmployeePayoutToCache(employee: Employee): void {
  const hasAny =
    Boolean(employee.preferredPaymentMethod) ||
    Boolean((employee.bkashNumber || '').trim()) ||
    Boolean((employee.nagadNumber || '').trim()) ||
    Boolean((employee.rocketNumber || '').trim()) ||
    Boolean((employee.bankAccount || '').trim());
  const cache = readEmployeePayoutCache();
  if (!hasAny) {
    if (employee.id in cache) {
      delete cache[employee.id];
      writeEmployeePayoutCache(cache);
    }
    return;
  }
  cache[employee.id] = {
    preferredPaymentMethod: employee.preferredPaymentMethod,
    bkashNumber: (employee.bkashNumber || '').trim(),
    nagadNumber: (employee.nagadNumber || '').trim(),
    rocketNumber: (employee.rocketNumber || '').trim(),
    bankAccount: (employee.bankAccount || '').trim(),
  };
  writeEmployeePayoutCache(cache);
}

export function removeEmployeePayoutFromCache(employeeId: string): void {
  const cache = readEmployeePayoutCache();
  if (employeeId in cache) {
    delete cache[employeeId];
    writeEmployeePayoutCache(cache);
  }
}

export function mergeEmployeeWithPayoutCache(
  employee: Employee,
  cache: Record<string, EmployeePayoutCacheEntry> = readEmployeePayoutCache()
): Employee {
  const cached = cache[employee.id];
  if (!cached) return employee;
  const preferredPaymentMethod =
    employee.preferredPaymentMethod || cached.preferredPaymentMethod;
  const bkashNumber = (employee.bkashNumber || '').trim() || cached.bkashNumber || '';
  const nagadNumber = (employee.nagadNumber || '').trim() || cached.nagadNumber || '';
  const rocketNumber = (employee.rocketNumber || '').trim() || cached.rocketNumber || '';
  const bankAccount = (employee.bankAccount || '').trim() || cached.bankAccount || '';
  return {
    ...employee,
    ...(preferredPaymentMethod ? { preferredPaymentMethod } : {}),
    ...(bkashNumber ? { bkashNumber } : {}),
    ...(nagadNumber ? { nagadNumber } : {}),
    ...(rocketNumber ? { rocketNumber } : {}),
    ...(bankAccount ? { bankAccount } : {}),
  };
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
  check_in_lat?: number | null;
  check_in_lng?: number | null;
  check_in_accuracy?: number | null;
  check_in_location_at?: string | null;
  check_in_location_label?: string | null;
}

export function mapRowToEmployee(row: SupabaseEmployeeRow): Employee {
  const validStatus: EmploymentStatus =
    row.status === 'Inactive' || row.status === 'On Leave' ? row.status : 'Active';
  const rawMethod = (row.preferred_payment_method || '').trim();
  const normalizedMethod = rawMethod ? normalizePaymentMethod(rawMethod) : undefined;
  const validMethod =
    normalizedMethod && PAYMENT_METHOD_ORDER.includes(normalizedMethod)
      ? normalizedMethod
      : undefined;
  const bkashNumber = (row.bkash_number || '').trim();
  const nagadNumber = (row.nagad_number || '').trim();
  const rocketNumber = (row.rocket_number || '').trim();
  const bankAccount = (row.bank_account || '').trim();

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
    ...(validMethod ? { preferredPaymentMethod: validMethod } : {}),
    ...(bkashNumber ? { bkashNumber } : {}),
    ...(nagadNumber ? { nagadNumber } : {}),
    ...(rocketNumber ? { rocketNumber } : {}),
    ...(bankAccount ? { bankAccount } : {}),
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
    preferred_payment_method: emp.preferredPaymentMethod || '',
    bkash_number: (emp.bkashNumber || '').trim(),
    nagad_number: (emp.nagadNumber || '').trim(),
    rocket_number: (emp.rocketNumber || '').trim(),
    bank_account: (emp.bankAccount || '').trim(),
  };
}

export function mapRowToAttendance(row: SupabaseAttendanceRow): AttendanceRecord {
  const validStatus: AttendanceStatus =
    row.status === 'Late' || row.status === 'Absent' || row.status === 'Leave'
      ? row.status
      : 'Present';
  const { cleanNote, location: noteLocation } = extractLocationFromNote(row.note);
  const hasColumnCoords = isValidLatLng(row.check_in_lat, row.check_in_lng);
  const resolvedLat = hasColumnCoords ? roundCoord(row.check_in_lat!) : noteLocation?.lat;
  const resolvedLng = hasColumnCoords ? roundCoord(row.check_in_lng!) : noteLocation?.lng;
  const resolvedAccuracy =
    hasColumnCoords &&
    typeof row.check_in_accuracy === 'number' &&
    Number.isFinite(row.check_in_accuracy) &&
    row.check_in_accuracy > 0
      ? Math.round(row.check_in_accuracy)
      : noteLocation?.accuracy;
  const resolvedAt =
    (hasColumnCoords && row.check_in_location_at) || noteLocation?.capturedAt || undefined;
  const resolvedLabel = (row.check_in_location_label || '').trim() || noteLocation?.label;

  return {
    id: row.id,
    employeeId: row.employee_id,
    date: row.date,
    status: validStatus,
    checkInTime: row.check_in ?? undefined,
    checkOutTime: row.check_out ?? undefined,
    workingHours: row.working_hours !== null && row.working_hours !== undefined ? Number(row.working_hours) : 0,
    notes: cleanNote,
    ...(isValidLatLng(resolvedLat, resolvedLng)
      ? {
          checkInLat: resolvedLat,
          checkInLng: resolvedLng,
          ...(resolvedAccuracy ? { checkInAccuracy: resolvedAccuracy } : {}),
          ...(resolvedAt ? { checkInLocationAt: resolvedAt } : {}),
          ...(resolvedLabel ? { checkInLocationLabel: resolvedLabel } : {}),
        }
      : {}),
  };
}

export function mapAttendanceToRow(
  record: AttendanceRecord,
  employeeName: string,
  includeLocationColumns: boolean = false
): SupabaseAttendanceRow {
  const cleanNote = stripLocationTagFromNote(record.notes);
  const location = getLocationFromAttendanceRecord(record);

  if (includeLocationColumns) {
    return {
      id: record.id || `att-${record.employeeId}-${record.date}`,
      employee_id: record.employeeId,
      employee_name: employeeName || 'Unknown Employee',
      date: record.date,
      status: record.status,
      check_in: record.checkInTime ?? null,
      check_out: record.checkOutTime ?? null,
      working_hours: record.workingHours ?? 0,
      note: cleanNote,
      check_in_lat: location ? location.lat : null,
      check_in_lng: location ? location.lng : null,
      check_in_accuracy: location?.accuracy ?? null,
      check_in_location_at: location?.capturedAt ?? null,
      check_in_location_label: location?.label ?? null,
    };
  }

  return {
    id: record.id || `att-${record.employeeId}-${record.date}`,
    employee_id: record.employeeId,
    employee_name: employeeName || 'Unknown Employee',
    date: record.date,
    status: record.status,
    check_in: record.checkInTime ?? null,
    check_out: record.checkOutTime ?? null,
    working_hours: record.workingHours ?? 0,
    note: appendLocationTagToNote(cleanNote, location),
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

export const EXTENDED_EMPLOYEE_COLUMNS =
  'id, name, father_name, mother_name, nid, role, department, hired_date, email, phone, salary, address, status, photo_url, preferred_payment_method, bkash_number, nagad_number, rocket_number, bank_account';
export const FULL_EMPLOYEE_COLUMNS =
  'id, name, father_name, mother_name, nid, role, department, hired_date, email, phone, salary, address, status, photo_url';
export const BASE_EMPLOYEE_COLUMNS =
  'id, name, role, department, hired_date, email, phone, salary, address, status, photo_url';
export const CORE_EMPLOYEE_COLUMNS =
  'id, name, role, department, hired_date, email, phone, salary, address, status';

export const EXTENDED_ATTENDANCE_COLUMNS =
  'id, employee_id, employee_name, date, status, check_in, check_out, working_hours, note, check_in_lat, check_in_lng, check_in_accuracy, check_in_location_at, check_in_location_label';
export const BASE_ATTENDANCE_COLUMNS =
  'id, employee_id, employee_name, date, status, check_in, check_out, working_hours, note';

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
  tier: 'full' | 'base' | 'core'
): Partial<SupabaseEmployeeRow> {
  const {
    preferred_payment_method: _pm,
    bkash_number: _bk,
    nagad_number: _ng,
    rocket_number: _rk,
    bank_account: _ba,
    ...fullWithoutPayout
  } = row;
  if (tier === 'full') {
    return fullWithoutPayout;
  }
  const { father_name: _f, mother_name: _m, nid: _n, photo_url, ...core } = fullWithoutPayout;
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
let cachedAttendanceTierIndex = 0;

function resetEmployeeTierIfSignatureChanged(signature: string) {
  if (cachedSignature !== signature) {
    cachedEmployeeTierIndex = 0;
    cachedAttendanceTierIndex = 0;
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

  const columnTiers = [
    EXTENDED_EMPLOYEE_COLUMNS,
    FULL_EMPLOYEE_COLUMNS,
    BASE_EMPLOYEE_COLUMNS,
    CORE_EMPLOYEE_COLUMNS,
  ];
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
      const cache = readEmployeePayoutCache();
      const mapped = (data as unknown as SupabaseEmployeeRow[] | null)?.map(mapRowToEmployee) || [];
      return mapped.map((emp) => mergeEmployeeWithPayoutCache(emp, cache));
    }

    lastError = error;
    lastStatus = status;
    if (!isMissingColumnError(error, status)) {
      break;
    }
  }

  throw new Error(formatSupabaseError(lastError, lastStatus, 'Failed to fetch employees from Supabase.'));
}

export const PUBLIC_OFFER_EMPLOYEE_COLUMNS =
  'id, name, role, department, hired_date, salary, address';

export type PublicOfferLetterEmployee = Pick<
  Employee,
  'id' | 'name' | 'role' | 'department' | 'hiredDate' | 'salary' | 'address'
>;

export async function fetchPublicOfferLetterEmployee(
  employeeId: string,
  config?: IntegrationConfig
): Promise<PublicOfferLetterEmployee | null> {
  const cleanId = (employeeId || '').trim();
  if (!cleanId) return null;
  const client = getSupabaseClient(config);
  if (!client) return null;

  const { data, error } = await client
    .from('employees')
    .select(PUBLIC_OFFER_EMPLOYEE_COLUMNS)
    .eq('id', cleanId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  const row = data as {
    id: string;
    name: string;
    role: string;
    department: string;
    hired_date: string;
    salary: number | null;
    address: string | null;
  };

  return {
    id: row.id,
    name: row.name,
    role: row.role,
    department: row.department,
    hiredDate: row.hired_date,
    salary: Number(row.salary) || 0,
    address: row.address || '',
  };
}

export async function insertEmployeeToSupabase(employee: Employee): Promise<Employee> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured.');
  }
  saveEmployeePayoutToCache(employee);
  const fullRow = mapEmployeeToRow(employee);
  const attempts: Array<{ row: Partial<SupabaseEmployeeRow>; columns: string }> = [
    { row: fullRow, columns: EXTENDED_EMPLOYEE_COLUMNS },
    { row: buildLegacyEmployeeRow(fullRow, 'full'), columns: FULL_EMPLOYEE_COLUMNS },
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
      const mapped = insertedRow
        ? mapRowToEmployee(insertedRow as unknown as SupabaseEmployeeRow)
        : employee;
      return mergeEmployeeWithPayoutCache(mapped);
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
  saveEmployeePayoutToCache(employee);
  const fullRow = mapEmployeeToRow(employee);
  const attempts: Array<{ row: Partial<SupabaseEmployeeRow>; columns: string }> = [
    { row: fullRow, columns: EXTENDED_EMPLOYEE_COLUMNS },
    { row: buildLegacyEmployeeRow(fullRow, 'full'), columns: FULL_EMPLOYEE_COLUMNS },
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
      const mapped = updatedRow
        ? mapRowToEmployee(updatedRow as unknown as SupabaseEmployeeRow)
        : employee;
      return mergeEmployeeWithPayoutCache(mapped);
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
  removeEmployeePayoutFromCache(employeeId);
}

export async function fetchAttendanceFromSupabase(): Promise<AttendanceRecord[]> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured.');
  }

  const columnTiers = [EXTENDED_ATTENDANCE_COLUMNS, BASE_ATTENDANCE_COLUMNS];
  const startIndex = Math.min(cachedAttendanceTierIndex, columnTiers.length - 1);
  let lastError: { message?: string; details?: string; hint?: string; code?: string } | null = null;
  let lastStatus: number | undefined;

  for (let i = startIndex; i < columnTiers.length; i++) {
    const columns = columnTiers[i];
    const { data, error, status } = await client
      .from('attendance')
      .select(columns)
      .order('date', { ascending: false });

    if (!error) {
      cachedAttendanceTierIndex = i;
      return (data as unknown as SupabaseAttendanceRow[] | null)?.map(mapRowToAttendance) || [];
    }

    lastError = error;
    lastStatus = status;
    if (!isMissingColumnError(error, status)) {
      break;
    }
  }

  throw new Error(formatSupabaseError(lastError, lastStatus, 'Failed to fetch attendance from Supabase.'));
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
  const tiers: Array<{ includeLocationColumns: boolean; columns: string }> = [
    { includeLocationColumns: true, columns: EXTENDED_ATTENDANCE_COLUMNS },
    { includeLocationColumns: false, columns: BASE_ATTENDANCE_COLUMNS },
  ];

  const startIndex = Math.min(cachedAttendanceTierIndex, tiers.length - 1);
  let lastError: { message?: string; details?: string; hint?: string; code?: string } | null = null;
  let lastStatus: number | undefined;

  for (let i = startIndex; i < tiers.length; i++) {
    const tier = tiers[i];
    const rows = records.map((rec) =>
      mapAttendanceToRow(
        rec,
        empNameById.get(rec.employeeId) || 'Employee',
        tier.includeLocationColumns
      )
    );

    const { data, error, status } = await client
      .from('attendance')
      .upsert(rows, { onConflict: 'employee_id,date' })
      .select(tier.columns);

    if (!error) {
      cachedAttendanceTierIndex = i;
      return (data as unknown as SupabaseAttendanceRow[] | null)?.map(mapRowToAttendance) || records;
    }

    // Fallback if the user's Supabase table defines primary key on `id` without a unique constraint on (employee_id, date)
    if (error.code === '42P10' || error.message?.toLowerCase().includes('no unique or exclusion constraint')) {
      const { data: fallbackData, error: fallbackError, status: fallbackStatus } = await client
        .from('attendance')
        .upsert(rows, { onConflict: 'id' })
        .select(tier.columns);

      if (!fallbackError) {
        cachedAttendanceTierIndex = i;
        return (fallbackData as unknown as SupabaseAttendanceRow[] | null)?.map(mapRowToAttendance) || records;
      }

      lastError = fallbackError;
      lastStatus = fallbackStatus;
      if (!isMissingColumnError(fallbackError, fallbackStatus)) {
        break;
      }
      continue;
    }

    lastError = error;
    lastStatus = status;
    if (!isMissingColumnError(error, status)) {
      break;
    }
  }

  throw new Error(formatSupabaseError(lastError, lastStatus, 'Failed to upsert attendance in Supabase.'));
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

export const EMPLOYEE_PAYOUT_COLUMNS_SQL = `-- Optional: run to sync per-employee payout methods & numbers across devices
ALTER TABLE employees ADD COLUMN IF NOT EXISTS preferred_payment_method TEXT DEFAULT '';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS bkash_number TEXT DEFAULT '';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS nagad_number TEXT DEFAULT '';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS rocket_number TEXT DEFAULT '';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS bank_account TEXT DEFAULT '';`;

export const ATTENDANCE_LOCATION_COLUMNS_SQL = `-- Optional: run to store punch-in GPS coordinates in dedicated columns
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS check_in_lat DOUBLE PRECISION;
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS check_in_lng DOUBLE PRECISION;
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS check_in_accuracy NUMERIC;
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS check_in_location_at TEXT;
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS check_in_location_label TEXT DEFAULT '';`;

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
  photo_url TEXT DEFAULT '',
  preferred_payment_method TEXT DEFAULT '',
  bkash_number TEXT DEFAULT '',
  nagad_number TEXT DEFAULT '',
  rocket_number TEXT DEFAULT '',
  bank_account TEXT DEFAULT ''
);

ALTER TABLE employees ADD COLUMN IF NOT EXISTS father_name TEXT DEFAULT '';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS mother_name TEXT DEFAULT '';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS nid TEXT DEFAULT '';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS preferred_payment_method TEXT DEFAULT '';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS bkash_number TEXT DEFAULT '';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS nagad_number TEXT DEFAULT '';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS rocket_number TEXT DEFAULT '';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS bank_account TEXT DEFAULT '';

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
