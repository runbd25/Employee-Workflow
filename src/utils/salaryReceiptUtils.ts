import { PaymentMethod, SalaryPayment } from '../types';
import {
  EmployeeSalaryMonthSummary,
  PAYMENT_METHOD_ORDER,
  normalizePaymentMethod,
} from './salaryUtils';

export interface DigitalSalaryReceiptPayload {
  v: 1;
  kind: 'payment';
  id: string;
  companyName: string;
  employeeName: string;
  employeeRole: string;
  employeeDepartment: string;
  salaryMonth: string;
  paymentDate: string;
  amount: number;
  method: PaymentMethod;
  accountNumber?: string;
  transactionId?: string;
  note?: string;
  recordedBy?: string;
  monthlySalary: number;
  paidAmount: number;
  remainingAmount: number;
  overpaidAmount: number;
  installmentCount: number;
}

export interface DigitalSalaryStatementInstallment {
  id: string;
  paymentDate: string;
  amount: number;
  method: PaymentMethod;
  accountNumber?: string;
  transactionId?: string;
  note?: string;
}

export interface DigitalSalaryStatementPayload {
  v: 1;
  kind: 'statement';
  companyName: string;
  employeeId: string;
  employeeName: string;
  employeeRole: string;
  employeeDepartment: string;
  salaryMonth: string;
  monthlySalary: number;
  paidAmount: number;
  remainingAmount: number;
  overpaidAmount: number;
  installmentCount: number;
  status: string;
  methodBreakdown: Record<PaymentMethod, number>;
  payments: DigitalSalaryStatementInstallment[];
}

export type DecodedReceiptData =
  | DigitalSalaryReceiptPayload
  | DigitalSalaryStatementPayload;

export interface ReceiptMethodTheme {
  headerBgClass: string;
  accentTextClass: string;
  accentBgClass: string;
  accentBorderClass: string;
  softBgClass: string;
  progressBarClass: string;
  subtitleBn: string;
  subtitleEn: string;
}

const RECEIPT_THEMES: Record<PaymentMethod, ReceiptMethodTheme> = {
  bKash: {
    headerBgClass: 'bg-gradient-to-br from-[#E2136E] via-[#D11165] to-[#A60B50]',
    accentTextClass: 'text-[#C2105E]',
    accentBgClass: 'bg-[#E2136E]',
    accentBorderClass: 'border-pink-200',
    softBgClass: 'bg-pink-50/80',
    progressBarClass: 'bg-[#E2136E]',
    subtitleBn: 'বিকাশ পেমেন্ট',
    subtitleEn: 'bKash Payment',
  },
  Nagad: {
    headerBgClass: 'bg-gradient-to-br from-[#F6621C] via-[#EA580C] to-[#C2410C]',
    accentTextClass: 'text-[#C2410C]',
    accentBgClass: 'bg-[#EA580C]',
    accentBorderClass: 'border-orange-200',
    softBgClass: 'bg-orange-50/80',
    progressBarClass: 'bg-[#EA580C]',
    subtitleBn: 'নগদ পেমেন্ট',
    subtitleEn: 'Nagad Payment',
  },
  Rocket: {
    headerBgClass: 'bg-gradient-to-br from-[#8C3494] via-[#7E22CE] to-[#581C87]',
    accentTextClass: 'text-[#7E22CE]',
    accentBgClass: 'bg-[#8C3494]',
    accentBorderClass: 'border-purple-200',
    softBgClass: 'bg-purple-50/80',
    progressBarClass: 'bg-[#8C3494]',
    subtitleBn: 'রকেট পেমেন্ট',
    subtitleEn: 'Rocket Payment',
  },
  Bank: {
    headerBgClass: 'bg-gradient-to-br from-[#0284C7] via-[#0369A1] to-[#0C4A6E]',
    accentTextClass: 'text-[#0369A1]',
    accentBgClass: 'bg-[#0284C7]',
    accentBorderClass: 'border-sky-200',
    softBgClass: 'bg-sky-50/80',
    progressBarClass: 'bg-[#0284C7]',
    subtitleBn: 'ব্যাংক ট্রান্সফার',
    subtitleEn: 'Bank Transfer',
  },
  Cash: {
    headerBgClass: 'bg-gradient-to-br from-[#059669] via-[#047857] to-[#065F46]',
    accentTextClass: 'text-[#047857]',
    accentBgClass: 'bg-[#059669]',
    accentBorderClass: 'border-emerald-200',
    softBgClass: 'bg-emerald-50/80',
    progressBarClass: 'bg-[#059669]',
    subtitleBn: 'নগদ (হাতে)',
    subtitleEn: 'Cash Payment',
  },
};

export function getReceiptTheme(method: PaymentMethod): ReceiptMethodTheme {
  return RECEIPT_THEMES[normalizePaymentMethod(method)] || RECEIPT_THEMES.bKash;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(binary, 'binary').toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(token: string): Uint8Array {
  const clean = token.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (clean.length % 4)) % 4;
  const padded = `${clean}${'='.repeat(padLen)}`;
  const binary =
    typeof atob === 'function'
      ? atob(padded)
      : Buffer.from(padded, 'base64').toString('binary');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeReceiptToken(payload: DecodedReceiptData): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function decodeReceiptToken(rawToken?: string | null): DecodedReceiptData | null {
  const token = (rawToken || '').trim();
  if (!token || token.length > 24000) return null;
  try {
    const bytes = base64UrlToBytes(token);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<DecodedReceiptData>;
    if (!parsed || typeof parsed !== 'object' || parsed.v !== 1) {
      return null;
    }

    if (parsed.kind === 'payment') {
      const amt = Number(parsed.amount);
      if (
        !parsed.id ||
        !parsed.employeeName ||
        !parsed.salaryMonth ||
        !parsed.paymentDate ||
        !Number.isFinite(amt) ||
        amt <= 0
      ) {
        return null;
      }
      return {
        v: 1,
        kind: 'payment',
        id: String(parsed.id),
        companyName: String(parsed.companyName || 'RunBD'),
        employeeName: String(parsed.employeeName),
        employeeRole: String(parsed.employeeRole || ''),
        employeeDepartment: String(parsed.employeeDepartment || ''),
        salaryMonth: String(parsed.salaryMonth),
        paymentDate: String(parsed.paymentDate),
        amount: Math.round(amt),
        method: normalizePaymentMethod(parsed.method),
        accountNumber: parsed.accountNumber ? String(parsed.accountNumber) : undefined,
        transactionId: parsed.transactionId ? String(parsed.transactionId) : undefined,
        note: parsed.note ? String(parsed.note) : undefined,
        recordedBy: parsed.recordedBy ? String(parsed.recordedBy) : undefined,
        monthlySalary: Math.max(0, Math.round(Number(parsed.monthlySalary) || 0)),
        paidAmount: Math.max(0, Math.round(Number(parsed.paidAmount) || 0)),
        remainingAmount: Math.max(0, Math.round(Number(parsed.remainingAmount) || 0)),
        overpaidAmount: Math.max(0, Math.round(Number(parsed.overpaidAmount) || 0)),
        installmentCount: Math.max(0, Math.round(Number(parsed.installmentCount) || 0)),
      };
    }

    if (parsed.kind === 'statement') {
      if (!parsed.employeeId || !parsed.employeeName || !parsed.salaryMonth) {
        return null;
      }
      const rawBreakdown = (parsed.methodBreakdown || {}) as Partial<Record<PaymentMethod, number>>;
      const methodBreakdown: Record<PaymentMethod, number> = {
        bKash: 0,
        Nagad: 0,
        Rocket: 0,
        Bank: 0,
        Cash: 0,
      };
      PAYMENT_METHOD_ORDER.forEach((m) => {
        methodBreakdown[m] = Math.max(0, Math.round(Number(rawBreakdown[m]) || 0));
      });
      const safePayments: DigitalSalaryStatementInstallment[] = Array.isArray(parsed.payments)
        ? parsed.payments
            .filter((item) => item && typeof item === 'object' && Number(item.amount) > 0)
            .slice(0, 60)
            .map((item) => ({
              id: String(item.id || ''),
              paymentDate: String(item.paymentDate || ''),
              amount: Math.max(0, Math.round(Number(item.amount) || 0)),
              method: normalizePaymentMethod(item.method),
              accountNumber: item.accountNumber ? String(item.accountNumber) : undefined,
              transactionId: item.transactionId ? String(item.transactionId) : undefined,
              note: item.note ? String(item.note) : undefined,
            }))
        : [];

      return {
        v: 1,
        kind: 'statement',
        companyName: String(parsed.companyName || 'RunBD'),
        employeeId: String(parsed.employeeId),
        employeeName: String(parsed.employeeName),
        employeeRole: String(parsed.employeeRole || ''),
        employeeDepartment: String(parsed.employeeDepartment || ''),
        salaryMonth: String(parsed.salaryMonth),
        monthlySalary: Math.max(0, Math.round(Number(parsed.monthlySalary) || 0)),
        paidAmount: Math.max(0, Math.round(Number(parsed.paidAmount) || 0)),
        remainingAmount: Math.max(0, Math.round(Number(parsed.remainingAmount) || 0)),
        overpaidAmount: Math.max(0, Math.round(Number(parsed.overpaidAmount) || 0)),
        installmentCount: Math.max(0, Math.round(Number(parsed.installmentCount) || 0)),
        status: String(parsed.status || 'Unpaid'),
        methodBreakdown,
        payments: safePayments,
      };
    }

    return null;
  } catch {
    return null;
  }
}

export function buildDigitalSalaryReceiptPayload(
  payment: SalaryPayment,
  summary: EmployeeSalaryMonthSummary,
  companyName: string = 'RunBD'
): DigitalSalaryReceiptPayload {
  return {
    v: 1,
    kind: 'payment',
    id: payment.id,
    companyName: (companyName || 'RunBD').trim() || 'RunBD',
    employeeName: summary.employee.name || payment.employeeName,
    employeeRole: summary.employee.role || '',
    employeeDepartment: summary.employee.department || '',
    salaryMonth: payment.salaryMonth,
    paymentDate: payment.paymentDate,
    amount: Math.max(0, Math.round(Number(payment.amount) || 0)),
    method: normalizePaymentMethod(payment.method),
    accountNumber: payment.accountNumber?.trim() || undefined,
    transactionId: payment.transactionId?.trim() || undefined,
    note: payment.note?.trim() || undefined,
    recordedBy: payment.recordedBy?.trim() || undefined,
    monthlySalary: summary.monthlySalary,
    paidAmount: summary.paidAmount,
    remainingAmount: summary.remainingAmount,
    overpaidAmount: summary.overpaidAmount,
    installmentCount: summary.installmentCount,
  };
}

export function buildDigitalSalaryStatementPayload(
  summary: EmployeeSalaryMonthSummary,
  companyName: string = 'RunBD'
): DigitalSalaryStatementPayload {
  return {
    v: 1,
    kind: 'statement',
    companyName: (companyName || 'RunBD').trim() || 'RunBD',
    employeeId: summary.employee.id,
    employeeName: summary.employee.name,
    employeeRole: summary.employee.role || '',
    employeeDepartment: summary.employee.department || '',
    salaryMonth: summary.salaryMonth,
    monthlySalary: summary.monthlySalary,
    paidAmount: summary.paidAmount,
    remainingAmount: summary.remainingAmount,
    overpaidAmount: summary.overpaidAmount,
    installmentCount: summary.installmentCount,
    status: summary.status,
    methodBreakdown: { ...summary.methodBreakdown },
    payments: summary.payments.slice(0, 60).map((p) => ({
      id: p.id,
      paymentDate: p.paymentDate,
      amount: Math.max(0, Math.round(Number(p.amount) || 0)),
      method: normalizePaymentMethod(p.method),
      accountNumber: p.accountNumber?.trim() || undefined,
      transactionId: p.transactionId?.trim() || undefined,
      note: p.note?.trim() || undefined,
    })),
  };
}

function normalizeOriginBase(portalOrigin?: string): string {
  const clean = (portalOrigin || '').trim().replace(/\/+$/, '');
  return clean || 'https://staff.runbd.org';
}

export function buildSalaryReceiptUrl(
  payment: SalaryPayment,
  summary: EmployeeSalaryMonthSummary,
  options: { portalOrigin?: string; companyName?: string } = {}
): string {
  const base = normalizeOriginBase(options.portalOrigin);
  const payload = buildDigitalSalaryReceiptPayload(
    payment,
    summary,
    options.companyName || 'RunBD'
  );
  const token = encodeReceiptToken(payload);
  return `${base}/receipt/${encodeURIComponent(payment.id)}?d=${token}`;
}

export function buildSalaryStatementUrl(
  summary: EmployeeSalaryMonthSummary,
  options: { portalOrigin?: string; companyName?: string } = {}
): string {
  const base = normalizeOriginBase(options.portalOrigin);
  const payload = buildDigitalSalaryStatementPayload(
    summary,
    options.companyName || 'RunBD'
  );
  const token = encodeReceiptToken(payload);
  return `${base}/receipt/statement/${encodeURIComponent(summary.employee.id)}?d=${token}`;
}
