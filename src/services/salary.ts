import { IntegrationConfig, SalaryPayment } from '../types';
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
