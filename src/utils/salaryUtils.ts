import { Employee, PaymentMethod, SalaryPayment } from '../types';
import { formatBDT } from './attendanceUtils';

export interface PaymentMethodMeta {
  value: PaymentMethod;
  label: string;
  labelBn: string;
  requiresAccountHint: string;
  requiresTrxHint: string;
  ussdCode?: string;
  badgeClass: string;
  chipClass: string;
  activeButtonClass: string;
  dotClass: string;
}

export const PAYMENT_METHODS: readonly PaymentMethodMeta[] = [
  {
    value: 'bKash',
    label: 'bKash',
    labelBn: 'বিকাশ',
    requiresAccountHint: 'e.g. 017XXXXXXXX',
    requiresTrxHint: 'e.g. BL93K2X7P1',
    ussdCode: '*247#',
    badgeClass: 'bg-pink-50 text-pink-700 border-pink-200',
    chipClass: 'bg-pink-50/80 text-pink-700 border-pink-200/80',
    activeButtonClass: 'bg-pink-600 text-white border-pink-600',
    dotClass: 'bg-pink-500',
  },
  {
    value: 'Nagad',
    label: 'Nagad',
    labelBn: 'নগদ',
    requiresAccountHint: 'e.g. 019XXXXXXXX',
    requiresTrxHint: 'e.g. 72A9F3K2',
    ussdCode: '*167#',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    chipClass: 'bg-orange-50/80 text-orange-700 border-orange-200/80',
    activeButtonClass: 'bg-orange-600 text-white border-orange-600',
    dotClass: 'bg-orange-500',
  },
  {
    value: 'Rocket',
    label: 'Rocket',
    labelBn: 'রকেট',
    requiresAccountHint: 'e.g. 017XXXXXXXX-X',
    requiresTrxHint: 'e.g. 4820193746',
    ussdCode: '*322#',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    chipClass: 'bg-purple-50/80 text-purple-700 border-purple-200/80',
    activeButtonClass: 'bg-purple-600 text-white border-purple-600',
    dotClass: 'bg-purple-500',
  },
  {
    value: 'Bank',
    label: 'Bank',
    labelBn: 'ব্যাংক',
    requiresAccountHint: 'Account / Routing No.',
    requiresTrxHint: 'Transfer / Cheque Ref',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    chipClass: 'bg-sky-50/80 text-sky-700 border-sky-200/80',
    activeButtonClass: 'bg-sky-600 text-white border-sky-600',
    dotClass: 'bg-sky-500',
  },
  {
    value: 'Cash',
    label: 'Cash',
    labelBn: 'নগদ (হাতে)',
    requiresAccountHint: 'Handed to / Receiver (optional)',
    requiresTrxHint: 'Voucher / Slip No. (optional)',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    chipClass: 'bg-emerald-50/80 text-emerald-700 border-emerald-200/80',
    activeButtonClass: 'bg-emerald-600 text-white border-emerald-600',
    dotClass: 'bg-emerald-500',
  },
] as const;

export const PAYMENT_METHOD_ORDER: readonly PaymentMethod[] = PAYMENT_METHODS.map((m) => m.value);

export function getPaymentMethodMeta(method: PaymentMethod): PaymentMethodMeta {
  return PAYMENT_METHODS.find((m) => m.value === method) || PAYMENT_METHODS[0];
}

export function normalizePaymentMethod(raw?: string): PaymentMethod {
  const clean = (raw || '').trim().toLowerCase();
  if (clean === 'bkash' || clean === 'বিকাশ') return 'bKash';
  if (clean === 'nagad' || clean === 'নগদ') return 'Nagad';
  if (clean === 'rocket' || clean === 'রকেট') return 'Rocket';
  if (clean === 'bank' || clean === 'ব্যাংক') return 'Bank';
  if (clean === 'cash' || clean === 'হাতে') return 'Cash';
  return 'bKash';
}

export function getEmployeePreferredMethod(
  employee?: Pick<Employee, 'preferredPaymentMethod' | 'bkashNumber' | 'nagadNumber' | 'rocketNumber' | 'bankAccount'> | null
): PaymentMethod {
  if (!employee) return 'bKash';
  if (employee.preferredPaymentMethod && PAYMENT_METHOD_ORDER.includes(employee.preferredPaymentMethod)) {
    return employee.preferredPaymentMethod;
  }
  if ((employee.bkashNumber || '').trim()) return 'bKash';
  if ((employee.nagadNumber || '').trim()) return 'Nagad';
  if ((employee.rocketNumber || '').trim()) return 'Rocket';
  if ((employee.bankAccount || '').trim()) return 'Bank';
  return 'bKash';
}

export function getEmployeeAccountForMethod(
  employee: Pick<Employee, 'phone' | 'bkashNumber' | 'nagadNumber' | 'rocketNumber' | 'bankAccount'> | null | undefined,
  method: PaymentMethod
): string {
  if (!employee) return '';
  if (method === 'bKash') {
    return (employee.bkashNumber || '').trim() || (employee.phone || '').trim();
  }
  if (method === 'Nagad') {
    return (employee.nagadNumber || '').trim() || (employee.phone || '').trim();
  }
  if (method === 'Rocket') {
    return (employee.rocketNumber || '').trim() || (employee.phone || '').trim();
  }
  if (method === 'Bank') {
    return (employee.bankAccount || '').trim();
  }
  return '';
}

export function normalizeTransactionId(raw?: string): string {
  return (raw || '').trim().replace(/\s+/g, '').toLowerCase();
}

export function findDuplicateTransactionPayment(
  allPayments: SalaryPayment[],
  transactionId?: string,
  excludePaymentId?: string
): SalaryPayment | null {
  const normalized = normalizeTransactionId(transactionId);
  if (!normalized) return null;
  for (const payment of allPayments) {
    if (excludePaymentId && payment.id === excludePaymentId) continue;
    if (normalizeTransactionId(payment.transactionId) === normalized) {
      return payment;
    }
  }
  return null;
}

export function buildUssdDialHref(ussdCode?: string): string | null {
  const code = (ussdCode || '').trim();
  if (!code) return null;
  return `tel:${encodeURIComponent(code)}`;
}

const SALARY_TAB_SUFFIX = ' - Salary';
const RESERVED_SALARY_SHEET_TABS = new Set([
  'employees',
  'attendance',
  'applications',
  'salary payments',
]);

export function buildEmployeeSalarySheetTabName(
  employeeName: string,
  employeeId?: string
): string {
  const cleaned = (employeeName || '')
    .replace(/[[\]*?:/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const shortSuffix = employeeId
    ? employeeId.replace(/[[\]*?:/\\]/g, '').slice(-4).trim()
    : '';

  let base = cleaned || (shortSuffix ? `Employee ${shortSuffix}` : 'Employee');
  // Strip any pre-existing "- Salary" suffix so we never double-suffix
  if (base.toLowerCase().endsWith(SALARY_TAB_SUFFIX.toLowerCase())) {
    base = base.slice(0, -SALARY_TAB_SUFFIX.length).trim();
  }
  if (!base) {
    base = shortSuffix ? `Employee ${shortSuffix}` : 'Employee';
  }
  if (RESERVED_SALARY_SHEET_TABS.has(base.toLowerCase())) {
    base = shortSuffix ? `${base} (${shortSuffix})` : `${base} Staff`;
  }

  const maxBaseLength = 100 - SALARY_TAB_SUFFIX.length;
  if (base.length > maxBaseLength) {
    base = base.slice(0, maxBaseLength).trim();
  }
  return `${base}${SALARY_TAB_SUFFIX}`;
}

export function getCurrentSalaryMonth(dateStr?: string): string {
  const clean = (dateStr || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return clean.slice(0, 7);
  }
  if (/^\d{4}-\d{2}$/.test(clean)) {
    return clean;
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function shiftSalaryMonth(monthKey: string, deltaMonths: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec((monthKey || '').trim());
  const now = new Date();
  const baseYear = match ? Number(match[1]) : now.getFullYear();
  const baseMonthIndex = match ? Number(match[2]) - 1 : now.getMonth();
  const target = new Date(baseYear, baseMonthIndex + deltaMonths, 1);
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatSalaryMonthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec((monthKey || '').trim());
  if (!match) return monthKey || '—';
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const name = MONTH_NAMES[monthIdx];
  if (!name) return monthKey;
  return `${name} ${year}`;
}

export function formatPaymentDateDisplay(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateStr || '').trim());
  if (!match) return dateStr || '—';
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const shortName = SHORT_MONTH_NAMES[monthIdx];
  if (!shortName) return dateStr;
  return `${shortName} ${day}, ${year}`;
}

export function createEmptyMethodTotals(): Record<PaymentMethod, number> {
  return {
    bKash: 0,
    Nagad: 0,
    Rocket: 0,
    Bank: 0,
    Cash: 0,
  };
}

export type SalaryMonthStatus = 'Paid' | 'Overpaid' | 'Partial' | 'Unpaid' | 'No Salary Set';

export interface EmployeeSalaryMonthSummary {
  employee: Employee;
  salaryMonth: string;
  monthlySalary: number;
  paidAmount: number;
  remainingAmount: number;
  overpaidAmount: number;
  progressPercent: number;
  status: SalaryMonthStatus;
  installmentCount: number;
  methodBreakdown: Record<PaymentMethod, number>;
  lastPaymentDate?: string;
  payments: SalaryPayment[];
}

export interface PayrollMonthOverview {
  salaryMonth: string;
  totalBudget: number;
  totalPaid: number;
  totalRemaining: number;
  totalOverpaid: number;
  overallProgressPercent: number;
  paidCount: number;
  overpaidCount: number;
  partialCount: number;
  unpaidCount: number;
  totalInstallments: number;
  methodTotals: Record<PaymentMethod, number>;
  rows: EmployeeSalaryMonthSummary[];
}

export function sortSalaryPaymentsDesc(payments: SalaryPayment[]): SalaryPayment[] {
  return payments.slice().sort((a, b) => {
    const dateCmp = (b.paymentDate || '').localeCompare(a.paymentDate || '');
    if (dateCmp !== 0) return dateCmp;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

export function computeEmployeeSalarySummary(
  employee: Employee,
  allPayments: SalaryPayment[],
  salaryMonth: string
): EmployeeSalaryMonthSummary {
  const monthlySalary = Math.max(0, Math.round(Number(employee.salary) || 0));
  const monthPayments = sortSalaryPaymentsDesc(
    allPayments.filter(
      (p) => p.employeeId === employee.id && p.salaryMonth === salaryMonth
    )
  );

  const methodBreakdown = createEmptyMethodTotals();
  let paidAmount = 0;

  monthPayments.forEach((p) => {
    const amt = Math.max(0, Math.round(Number(p.amount) || 0));
    paidAmount += amt;
    const method = normalizePaymentMethod(p.method);
    methodBreakdown[method] += amt;
  });

  const remainingAmount = Math.max(0, monthlySalary - paidAmount);
  const overpaidAmount = Math.max(0, paidAmount - monthlySalary);
  const rawPct = monthlySalary > 0 ? (paidAmount / monthlySalary) * 100 : paidAmount > 0 ? 100 : 0;
  const progressPercent = Math.min(100, Math.round(rawPct));

  let status: SalaryMonthStatus = 'Unpaid';
  if (monthlySalary === 0) {
    status = paidAmount > 0 ? 'Overpaid' : 'No Salary Set';
  } else if (paidAmount === 0) {
    status = 'Unpaid';
  } else if (paidAmount > monthlySalary) {
    status = 'Overpaid';
  } else if (paidAmount === monthlySalary) {
    status = 'Paid';
  } else {
    status = 'Partial';
  }

  return {
    employee,
    salaryMonth,
    monthlySalary,
    paidAmount,
    remainingAmount,
    overpaidAmount,
    progressPercent,
    status,
    installmentCount: monthPayments.length,
    methodBreakdown,
    lastPaymentDate: monthPayments[0]?.paymentDate,
    payments: monthPayments,
  };
}

export function computePayrollOverview(
  employees: Employee[],
  allPayments: SalaryPayment[],
  salaryMonth: string
): PayrollMonthOverview {
  const paidEmpIdsInMonth = new Set(
    allPayments.filter((p) => p.salaryMonth === salaryMonth).map((p) => p.employeeId)
  );

  // Include active / on-leave employees, plus inactive employees if they received a payment this month
  const relevantEmployees = employees.filter(
    (emp) => emp.status !== 'Inactive' || paidEmpIdsInMonth.has(emp.id)
  );

  const methodTotals = createEmptyMethodTotals();
  let totalBudget = 0;
  let totalPaid = 0;
  let totalRemaining = 0;
  let totalOverpaid = 0;
  let paidCount = 0;
  let overpaidCount = 0;
  let partialCount = 0;
  let unpaidCount = 0;
  let totalInstallments = 0;

  const rows = relevantEmployees.map((emp) => {
    const summary = computeEmployeeSalarySummary(emp, allPayments, salaryMonth);
    totalBudget += summary.monthlySalary;
    totalPaid += summary.paidAmount;
    totalRemaining += summary.remainingAmount;
    totalOverpaid += summary.overpaidAmount;
    totalInstallments += summary.installmentCount;

    PAYMENT_METHOD_ORDER.forEach((m) => {
      methodTotals[m] += summary.methodBreakdown[m];
    });

    if (summary.status === 'Paid') paidCount += 1;
    else if (summary.status === 'Overpaid') overpaidCount += 1;
    else if (summary.status === 'Partial') partialCount += 1;
    else if (summary.status === 'Unpaid') unpaidCount += 1;

    return summary;
  });

  // Sort: Partial first (active installment tracking), then Unpaid, Overpaid, Paid, No Salary Set
  const statusRank: Record<SalaryMonthStatus, number> = {
    Partial: 0,
    Unpaid: 1,
    Overpaid: 2,
    Paid: 3,
    'No Salary Set': 4,
  };
  rows.sort((a, b) => {
    const rankDiff = statusRank[a.status] - statusRank[b.status];
    if (rankDiff !== 0) return rankDiff;
    return a.employee.name.localeCompare(b.employee.name);
  });

  const overallProgressPercent =
    totalBudget > 0 ? Math.min(100, Math.round((totalPaid / totalBudget) * 100)) : 0;

  return {
    salaryMonth,
    totalBudget,
    totalPaid,
    totalRemaining,
    totalOverpaid,
    overallProgressPercent,
    paidCount,
    overpaidCount,
    partialCount,
    unpaidCount,
    totalInstallments,
    methodTotals,
    rows,
  };
}

export function filterSalaryPayments(
  payments: SalaryPayment[],
  filters: {
    salaryMonth?: string;
    employeeId?: string;
    method?: 'All' | PaymentMethod;
    searchQuery?: string;
  }
): SalaryPayment[] {
  const query = (filters.searchQuery || '').trim().toLowerCase();
  const methodFilter = filters.method || 'All';
  const empFilter = filters.employeeId || '';
  const monthFilter = filters.salaryMonth || '';

  return sortSalaryPaymentsDesc(
    payments.filter((p) => {
      if (monthFilter && p.salaryMonth !== monthFilter) return false;
      if (empFilter && p.employeeId !== empFilter) return false;
      if (methodFilter !== 'All' && p.method !== methodFilter) return false;
      if (query) {
        const hay = [
          p.employeeName,
          p.method,
          p.accountNumber || '',
          p.transactionId || '',
          p.note || '',
          p.paymentDate,
          p.salaryMonth,
          String(p.amount),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
  );
}

export function buildQuickAmountPresets(
  remainingAmount: number,
  monthlySalary: number
): Array<{ label: string; amount: number; isFullDue?: boolean }> {
  const presets: Array<{ label: string; amount: number; isFullDue?: boolean }> = [];
  const baseValues = [1000, 2000, 3000, 5000];
  const maxRef = remainingAmount > 0 ? remainingAmount : monthlySalary;

  baseValues.forEach((val) => {
    if (maxRef <= 0 || val < maxRef) {
      presets.push({ label: formatBDT(val), amount: val });
    }
  });

  if (remainingAmount > 0) {
    presets.push({
      label: `Full Due (${formatBDT(remainingAmount)})`,
      amount: remainingAmount,
      isFullDue: true,
    });
  } else if (monthlySalary > 0 && !presets.some((p) => p.amount === monthlySalary)) {
    presets.push({
      label: `Full Salary (${formatBDT(monthlySalary)})`,
      amount: monthlySalary,
      isFullDue: true,
    });
  }

  return presets;
}

export function validateSalaryPaymentInput(input: {
  employeeId: string;
  salaryMonth: string;
  paymentDate: string;
  amount: number | string;
  method: PaymentMethod;
}): { valid: boolean; amount: number; error?: string } {
  if (!input.employeeId || !input.employeeId.trim()) {
    return { valid: false, amount: 0, error: 'Please select an employee.' };
  }
  if (!/^\d{4}-\d{2}$/.test((input.salaryMonth || '').trim())) {
    return { valid: false, amount: 0, error: 'Please select a valid salary month (YYYY-MM).' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test((input.paymentDate || '').trim())) {
    return { valid: false, amount: 0, error: 'Please select a valid payment date.' };
  }
  const numericAmount = Number(String(input.amount).replace(/[,৳\s]/g, ''));
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return { valid: false, amount: 0, error: 'Please enter a payment amount greater than 0.' };
  }
  const rounded = Math.round(numericAmount);
  if (rounded <= 0) {
    return { valid: false, amount: 0, error: 'Amount must be at least ৳ 1.' };
  }
  if (!PAYMENT_METHOD_ORDER.includes(input.method)) {
    return { valid: false, amount: 0, error: 'Please select a valid payment method.' };
  }
  return { valid: true, amount: rounded };
}

export function createSalaryPaymentId(): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `pay-${Date.now()}-${rand}`;
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildSalaryPaymentsCsv(
  payments: SalaryPayment[],
  employees: Employee[],
  salaryMonth?: string
): string {
  const empById = new Map(employees.map((e) => [e.id, e]));
  const headers = [
    'Payment Date',
    'Salary Month',
    'Employee Name',
    'Role',
    'Department',
    'Monthly Salary (BDT)',
    'Paid Amount (BDT)',
    'Payment Method',
    'Account / Number',
    'Transaction ID',
    'Note',
    'Recorded By',
  ];

  const rows = sortSalaryPaymentsDesc(payments).map((p) => {
    const emp = empById.get(p.employeeId);
    return [
      p.paymentDate,
      p.salaryMonth,
      escapeCsvCell(p.employeeName || emp?.name || ''),
      escapeCsvCell(emp?.role || ''),
      escapeCsvCell(emp?.department || ''),
      escapeCsvCell(emp ? formatBDT(emp.salary) : ''),
      p.amount,
      p.method,
      escapeCsvCell(p.accountNumber || ''),
      escapeCsvCell(p.transactionId || ''),
      escapeCsvCell(p.note || ''),
      escapeCsvCell(p.recordedBy || ''),
    ].join(',');
  });

  const titleRow = salaryMonth
    ? `Salary Payout History (${formatSalaryMonthLabel(salaryMonth)})`
    : 'Salary Payout History';

  return [escapeCsvCell(titleRow), headers.join(','), ...rows].join('\n');
}

export function buildEmployeeSalaryStatementText(
  summary: EmployeeSalaryMonthSummary,
  companyName: string = 'RunBD',
  statementUrl?: string
): string {
  const monthLabel = formatSalaryMonthLabel(summary.salaryMonth);
  const lines: string[] = [
    `${companyName} — স্যালারি পেমেন্ট স্টেটমেন্ট (${monthLabel})`,
    `এমপ্লয়ি: ${summary.employee.name} (${summary.employee.role})`,
    `মাসিক বেতন: ${formatBDT(summary.monthlySalary)}`,
    `মোট পরিশোধ: ${formatBDT(summary.paidAmount)} (${summary.installmentCount} কিস্তি)`,
    summary.overpaidAmount > 0
      ? `অতিরিক্ত পরিশোধ: ${formatBDT(summary.overpaidAmount)}`
      : `বাকি আছে: ${formatBDT(summary.remainingAmount)}`,
    '',
    'পেমেন্ট হিস্ট্রি:',
  ];

  if (summary.payments.length === 0) {
    lines.push('- এই মাসে এখনো কোনো পেমেন্ট এন্ট্রি নেই।');
  } else {
    summary.payments.forEach((p, idx) => {
      const meta = getPaymentMethodMeta(p.method);
      const refParts: string[] = [];
      if (p.accountNumber) refParts.push(p.accountNumber);
      if (p.transactionId) refParts.push(`TrxID: ${p.transactionId}`);
      if (p.note) refParts.push(p.note);
      const extra = refParts.length > 0 ? ` (${refParts.join(' · ')})` : '';
      lines.push(
        `${idx + 1}. ${formatPaymentDateDisplay(p.paymentDate)} — ${formatBDT(p.amount)} [${meta.label}/${meta.labelBn}]${extra}`
      );
    });
  }

  if (statementUrl && statementUrl.trim()) {
    lines.push('');
    lines.push('ডিজিটাল স্টেটমেন্ট দেখুন:');
    lines.push(statementUrl.trim());
  }

  return lines.join('\n');
}

export function buildSalaryPaymentReceiptText(
  payment: SalaryPayment,
  summary: Pick<EmployeeSalaryMonthSummary, 'monthlySalary' | 'paidAmount' | 'remainingAmount' | 'overpaidAmount'>,
  companyName: string = 'RunBD',
  receiptUrl?: string
): string {
  const meta = getPaymentMethodMeta(payment.method);
  const lines: string[] = [
    `${companyName} — স্যালারি পেমেন্ট রসিদ`,
    `এমপ্লয়ি: ${payment.employeeName}`,
    `মাস: ${formatSalaryMonthLabel(payment.salaryMonth)}`,
    `তারিখ: ${formatPaymentDateDisplay(payment.paymentDate)}`,
    `পরিমাণ: ${formatBDT(payment.amount)}`,
    `মাধ্যম: ${meta.label} (${meta.labelBn})`,
  ];
  if (payment.accountNumber) {
    lines.push(`নম্বর/অ্যাকাউন্ট: ${payment.accountNumber}`);
  }
  if (payment.transactionId) {
    lines.push(`TrxID / রেফারেন্স: ${payment.transactionId}`);
  }
  if (payment.note) {
    lines.push(`নোট: ${payment.note}`);
  }
  lines.push('');
  lines.push(`মোট বেতন: ${formatBDT(summary.monthlySalary)}`);
  lines.push(`এ পর্যন্ত পরিশোধ: ${formatBDT(summary.paidAmount)}`);
  lines.push(
    summary.overpaidAmount > 0
      ? `অতিরিক্ত: ${formatBDT(summary.overpaidAmount)}`
      : `বাকি আছে: ${formatBDT(summary.remainingAmount)}`
  );
  if (receiptUrl && receiptUrl.trim()) {
    lines.push('');
    lines.push('ডিজিটাল রসিদ দেখুন:');
    lines.push(receiptUrl.trim());
  }
  return lines.join('\n');
}

export function buildEmployeeWhatsAppReceiptUrl(
  phone: string | undefined,
  text: string
): string | null {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  let normalized = digits;
  if (normalized.startsWith('01') && normalized.length === 11) {
    normalized = `88${normalized}`;
  } else if (normalized.startsWith('1') && normalized.length === 10) {
    normalized = `880${normalized}`;
  }
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}
