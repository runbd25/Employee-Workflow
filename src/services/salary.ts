import { Employee, IntegrationConfig, SalaryPayment } from '../types';
import {
  getSupabaseClient,
  isMissingTableError,
  formatSupabaseError,
} from './supabaseClient';
import { getIntegrationConfig, isSupabaseConfigured } from './integrations';
import { normalizePaymentMethod, sortSalaryPaymentsDesc } from '../utils/salaryUtils';

export const SALARY_PAYMENTS_STORAGE_KEY = 'workforce_salary_payments_v1';

interface SupabaseSalaryPaymentRow {
  id: string;
  employee_id: string;
  employee_name: string;
  salary_month: string;
  payment_date: string;
  amount: number;
  method: string;
  account_number?: string | null;
  transaction_id?: string | null;
  note?: string | null;
  created_at: string;
  recorded_by?: string | null;
}

function mapRowToPayment(row: SupabaseSalaryPaymentRow): SalaryPayment {
  return {
    id: row.id,
    employeeId: row.employee_id,
    employeeName: row.employee_name || 'Employee',
    salaryMonth: row.salary_month,
    paymentDate: row.payment_date,
    amount: Math.max(0, Math.round(Number(row.amount) || 0)),
    method: normalizePaymentMethod(row.method),
    accountNumber: row.account_number || '',
    transactionId: row.transaction_id || '',
    note: row.note || '',
    createdAt: row.created_at,
    recordedBy: row.recorded_by || '',
  };
}

function mapPaymentToRow(payment: SalaryPayment): SupabaseSalaryPaymentRow {
  return {
    id: payment.id,
    employee_id: payment.employeeId,
    employee_name: payment.employeeName,
    salary_month: payment.salaryMonth,
    payment_date: payment.paymentDate,
    amount: Math.max(0, Math.round(Number(payment.amount) || 0)),
    method: normalizePaymentMethod(payment.method),
    account_number: payment.accountNumber || '',
    transaction_id: payment.transactionId || '',
    note: payment.note || '',
    created_at: payment.createdAt,
    recorded_by: payment.recordedBy || '',
  };
}

export function getLocalSalaryPayments(): SalaryPayment[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SALARY_PAYMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? sortSalaryPaymentsDesc(parsed as SalaryPayment[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalSalaryPayments(payments: SalaryPayment[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(
      SALARY_PAYMENTS_STORAGE_KEY,
      JSON.stringify(sortSalaryPaymentsDesc(payments))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export const SALARY_PAYMENTS_TABLE_SQL = `-- Optional: run in Supabase SQL Editor to sync salary installment history across devices
CREATE TABLE IF NOT EXISTS salary_payments (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  employee_name TEXT NOT NULL,
  salary_month TEXT NOT NULL,
  payment_date DATE NOT NULL,
  amount NUMERIC NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL,
  account_number TEXT DEFAULT '',
  transaction_id TEXT DEFAULT '',
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  recorded_by TEXT DEFAULT ''
);

GRANT ALL ON TABLE salary_payments TO anon, authenticated;
ALTER TABLE salary_payments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all salary_payments access" ON salary_payments;
CREATE POLICY "Allow all salary_payments access" ON salary_payments FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);`;

let cachedMissingTableUrl: string | null = null;

function getMissingTableSignature(config: IntegrationConfig): string {
  return (config.supabaseUrl || '').trim().toLowerCase();
}

export async function fetchSalaryPayments(
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ payments: SalaryPayment[]; source: 'supabase' | 'local' }> {
  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  const sig = getMissingTableSignature(config);
  if (!client || (sig && cachedMissingTableUrl === sig)) {
    return { payments: getLocalSalaryPayments(), source: 'local' };
  }

  const { data, error, status } = await client
    .from('salary_payments')
    .select('*')
    .order('payment_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    if (isMissingTableError(error, status)) {
      cachedMissingTableUrl = sig;
      return { payments: getLocalSalaryPayments(), source: 'local' };
    }
    throw new Error(formatSupabaseError(error, status, 'Failed to fetch salary payments.'));
  }

  cachedMissingTableUrl = null;
  const mapped = sortSalaryPaymentsDesc(
    ((data as SupabaseSalaryPaymentRow[] | null) || []).map(mapRowToPayment)
  );
  saveLocalSalaryPayments(mapped);
  return { payments: mapped, source: 'supabase' };
}

export async function upsertSalaryPayment(
  payment: SalaryPayment,
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ payment: SalaryPayment; source: 'supabase' | 'local' }> {
  const localExisting = getLocalSalaryPayments();
  const nextLocal = sortSalaryPaymentsDesc([
    payment,
    ...localExisting.filter((item) => item.id !== payment.id),
  ]);

  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  const sig = getMissingTableSignature(config);
  if (!client || (sig && cachedMissingTableUrl === sig)) {
    saveLocalSalaryPayments(nextLocal);
    return { payment, source: 'local' };
  }

  const { data, error, status } = await client
    .from('salary_payments')
    .upsert(mapPaymentToRow(payment), { onConflict: 'id' })
    .select('*')
    .single();

  if (error) {
    if (isMissingTableError(error, status)) {
      cachedMissingTableUrl = sig;
      saveLocalSalaryPayments(nextLocal);
      return { payment, source: 'local' };
    }
    throw new Error(formatSupabaseError(error, status, 'Failed to save salary payment.'));
  }

  cachedMissingTableUrl = null;
  const saved = data ? mapRowToPayment(data as SupabaseSalaryPaymentRow) : payment;
  saveLocalSalaryPayments(
    sortSalaryPaymentsDesc([
      saved,
      ...localExisting.filter((item) => item.id !== saved.id),
    ])
  );
  return { payment: saved, source: 'supabase' };
}

export async function deleteSalaryPayment(
  paymentId: string,
  config: IntegrationConfig = getIntegrationConfig()
): Promise<{ source: 'supabase' | 'local' }> {
  const nextLocal = getLocalSalaryPayments().filter((item) => item.id !== paymentId);
  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  const sig = getMissingTableSignature(config);
  if (!client || (sig && cachedMissingTableUrl === sig)) {
    saveLocalSalaryPayments(nextLocal);
    return { source: 'local' };
  }

  const { error, status } = await client
    .from('salary_payments')
    .delete()
    .eq('id', paymentId);

  if (error) {
    if (isMissingTableError(error, status)) {
      cachedMissingTableUrl = sig;
      saveLocalSalaryPayments(nextLocal);
      return { source: 'local' };
    }
    throw new Error(formatSupabaseError(error, status, 'Failed to delete salary payment.'));
  }

  cachedMissingTableUrl = null;
  saveLocalSalaryPayments(nextLocal);
  return { source: 'supabase' };
}

interface PublicReceiptEmployeeRow {
  id: string;
  name: string;
  role?: string | null;
  department?: string | null;
  salary?: number | null;
}

function buildMinimalReceiptEmployee(
  id: string,
  name: string,
  row?: PublicReceiptEmployeeRow | null
): Employee {
  return {
    id,
    name: (row?.name || name || 'Employee').trim() || 'Employee',
    role: row?.role || '',
    department: row?.department || '',
    hiredDate: '',
    email: '',
    phone: '',
    salary: Math.max(0, Math.round(Number(row?.salary) || 0)),
    address: '',
    status: 'Active',
    avatarUrl: '',
  };
}

export async function fetchPublicSalaryReceiptData(
  paymentId: string,
  config: IntegrationConfig = getIntegrationConfig(),
  companyName: string = 'RunBD'
): Promise<import('../utils/salaryReceiptUtils').DigitalSalaryReceiptPayload | null> {
  const { buildDigitalSalaryReceiptPayload } = await import('../utils/salaryReceiptUtils');
  const { computeEmployeeSalarySummary } = await import('../utils/salaryUtils');
  const { getEmployees } = await import('./storage');

  const cleanId = (paymentId || '').trim();
  if (!cleanId) return null;

  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  if (client) {
    try {
      const { data: targetRow, error: payErr } = await client
        .from('salary_payments')
        .select(
          'id, employee_id, employee_name, salary_month, payment_date, amount, method, account_number, transaction_id, note, created_at, recorded_by'
        )
        .eq('id', cleanId)
        .maybeSingle();

      if (!payErr && targetRow) {
        const payment = mapRowToPayment(targetRow as SupabaseSalaryPaymentRow);

        const [empRes, monthRes] = await Promise.all([
          client
            .from('employees')
            .select('id, name, role, department, salary')
            .eq('id', payment.employeeId)
            .maybeSingle(),
          client
            .from('salary_payments')
            .select(
              'id, employee_id, employee_name, salary_month, payment_date, amount, method, account_number, transaction_id, note, created_at, recorded_by'
            )
            .eq('employee_id', payment.employeeId)
            .eq('salary_month', payment.salaryMonth),
        ]);

        const empRow = !empRes.error
          ? (empRes.data as PublicReceiptEmployeeRow | null)
          : null;
        const monthPayments =
          !monthRes.error && Array.isArray(monthRes.data)
            ? sortSalaryPaymentsDesc(
                (monthRes.data as SupabaseSalaryPaymentRow[]).map(mapRowToPayment)
              )
            : [payment];

        const employee = buildMinimalReceiptEmployee(
          payment.employeeId,
          payment.employeeName,
          empRow
        );
        const summary = computeEmployeeSalarySummary(
          employee,
          monthPayments,
          payment.salaryMonth
        );
        return buildDigitalSalaryReceiptPayload(payment, summary, companyName);
      }
    } catch {
      // Fall through to local fallback below
    }
  }

  // Same-browser local fallback (e.g., offline / local-only workspace)
  const localPayments = getLocalSalaryPayments();
  const matched = localPayments.find((p) => p.id === cleanId);
  if (!matched) return null;
  const localEmp = getEmployees().find((e) => e.id === matched.employeeId);
  const employee = localEmp
    ? {
        ...buildMinimalReceiptEmployee(localEmp.id, localEmp.name),
        role: localEmp.role || '',
        department: localEmp.department || '',
        salary: Math.max(0, Math.round(Number(localEmp.salary) || 0)),
      }
    : buildMinimalReceiptEmployee(matched.employeeId, matched.employeeName);
  const summary = computeEmployeeSalarySummary(
    employee,
    localPayments,
    matched.salaryMonth
  );
  return buildDigitalSalaryReceiptPayload(matched, summary, companyName);
}

export async function fetchPublicSalaryStatementData(
  employeeId: string,
  salaryMonth: string,
  config: IntegrationConfig = getIntegrationConfig(),
  companyName: string = 'RunBD'
): Promise<import('../utils/salaryReceiptUtils').DigitalSalaryStatementPayload | null> {
  const { buildDigitalSalaryStatementPayload } = await import('../utils/salaryReceiptUtils');
  const { computeEmployeeSalarySummary } = await import('../utils/salaryUtils');
  const { getEmployees } = await import('./storage');

  const cleanEmpId = (employeeId || '').trim();
  const cleanMonth = (salaryMonth || '').trim();
  if (!cleanEmpId || !/^\d{4}-\d{2}$/.test(cleanMonth)) return null;

  const client = isSupabaseConfigured(config) ? getSupabaseClient(config) : null;
  if (client) {
    try {
      const [empRes, monthRes] = await Promise.all([
        client
          .from('employees')
          .select('id, name, role, department, salary')
          .eq('id', cleanEmpId)
          .maybeSingle(),
        client
          .from('salary_payments')
          .select(
            'id, employee_id, employee_name, salary_month, payment_date, amount, method, account_number, transaction_id, note, created_at, recorded_by'
          )
          .eq('employee_id', cleanEmpId)
          .eq('salary_month', cleanMonth),
      ]);

      const empRow = !empRes.error
        ? (empRes.data as PublicReceiptEmployeeRow | null)
        : null;
      const monthPayments =
        !monthRes.error && Array.isArray(monthRes.data)
          ? sortSalaryPaymentsDesc(
              (monthRes.data as SupabaseSalaryPaymentRow[]).map(mapRowToPayment)
            )
          : [];

      if (empRow || monthPayments.length > 0) {
        const employee = buildMinimalReceiptEmployee(
          cleanEmpId,
          monthPayments[0]?.employeeName || 'Employee',
          empRow
        );
        const summary = computeEmployeeSalarySummary(
          employee,
          monthPayments,
          cleanMonth
        );
        return buildDigitalSalaryStatementPayload(summary, companyName);
      }
    } catch {
      // Fall through to local fallback below
    }
  }

  // Same-browser local fallback
  const localPayments = getLocalSalaryPayments();
  const localEmp = getEmployees().find((e) => e.id === cleanEmpId);
  const matchingLocalPayments = localPayments.filter(
    (p) => p.employeeId === cleanEmpId && p.salaryMonth === cleanMonth
  );
  if (!localEmp && matchingLocalPayments.length === 0) return null;
  const employee = localEmp
    ? {
        ...buildMinimalReceiptEmployee(localEmp.id, localEmp.name),
        role: localEmp.role || '',
        department: localEmp.department || '',
        salary: Math.max(0, Math.round(Number(localEmp.salary) || 0)),
      }
    : buildMinimalReceiptEmployee(
        cleanEmpId,
        matchingLocalPayments[0]?.employeeName || 'Employee'
      );
  const summary = computeEmployeeSalarySummary(employee, localPayments, cleanMonth);
  return buildDigitalSalaryStatementPayload(summary, companyName);
}
