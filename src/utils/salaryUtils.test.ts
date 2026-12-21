import test from 'node:test';
import assert from 'node:assert/strict';
import { Employee, SalaryPayment } from '../types';
import {
  buildEmployeeSalarySheetTabName,
  buildQuickAmountPresets,
  buildSalaryPaymentsCsv,
  buildSalaryPaymentReceiptText,
  buildEmployeeSalaryStatementText,
  buildEmployeeWhatsAppReceiptUrl,
  buildUssdDialHref,
  computeEmployeeSalarySummary,
  computePayrollOverview,
  filterSalaryPayments,
  findDuplicateTransactionPayment,
  formatSalaryMonthLabel,
  getEmployeeAccountForMethod,
  getEmployeePreferredMethod,
  getPaymentMethodMeta,
  shiftSalaryMonth,
  validateSalaryPaymentInput,
} from './salaryUtils';

const sampleEmployees: Employee[] = [
  {
    id: 'emp-1',
    name: 'Sibly Sadik Shimul',
    role: 'Web Developer',
    department: 'Engineer',
    email: 'sadik@example.com',
    phone: '01619184281',
    hiredDate: '2026-10-28',
    salary: 12000,
    address: 'Dhaka',
    status: 'Active',
    avatarUrl: '',
  },
  {
    id: 'emp-2',
    name: 'Shanaz',
    role: 'Call Center',
    department: 'Call Center',
    email: 'shanaz@example.com',
    phone: '+8801963560811',
    hiredDate: '2026-11-01',
    salary: 7000,
    address: 'Dhaka',
    status: 'Active',
    avatarUrl: '',
  },
  {
    id: 'emp-3',
    name: 'Farhan',
    role: 'Data Collect',
    department: 'Data Collect',
    email: 'farhan@example.com',
    phone: '01614881966',
    hiredDate: '2026-11-28',
    salary: 7000,
    address: 'Dhaka',
    status: 'Inactive',
    avatarUrl: '',
  },
];

const samplePayments: SalaryPayment[] = [
  {
    id: 'pay-1',
    employeeId: 'emp-1',
    employeeName: 'Sibly Sadik Shimul',
    salaryMonth: '2026-12',
    paymentDate: '2026-12-05',
    amount: 2000,
    method: 'bKash',
    accountNumber: '01619184281',
    transactionId: 'BK123',
    note: '1st installment',
    createdAt: '2026-12-05T10:00:00.000Z',
  },
  {
    id: 'pay-2',
    employeeId: 'emp-1',
    employeeName: 'Sibly Sadik Shimul',
    salaryMonth: '2026-12',
    paymentDate: '2026-12-10',
    amount: 1000,
    method: 'Nagad',
    accountNumber: '01619184281',
    transactionId: 'NG456',
    note: '2nd installment',
    createdAt: '2026-12-10T10:00:00.000Z',
  },
  {
    id: 'pay-3',
    employeeId: 'emp-1',
    employeeName: 'Sibly Sadik Shimul',
    salaryMonth: '2026-12',
    paymentDate: '2026-12-15',
    amount: 3000,
    method: 'Cash',
    note: 'Hand cash',
    createdAt: '2026-12-15T10:00:00.000Z',
  },
  {
    id: 'pay-4',
    employeeId: 'emp-1',
    employeeName: 'Sibly Sadik Shimul',
    salaryMonth: '2026-11',
    paymentDate: '2026-11-28',
    amount: 12000,
    method: 'Bank',
    createdAt: '2026-11-28T10:00:00.000Z',
  },
  {
    id: 'pay-5',
    employeeId: 'emp-2',
    employeeName: 'Shanaz',
    salaryMonth: '2026-12',
    paymentDate: '2026-12-18',
    amount: 7000,
    method: 'bKash',
    createdAt: '2026-12-18T10:00:00.000Z',
  },
];

test('computeEmployeeSalarySummary accurately tracks split installments and isolates by month', () => {
  const decSummary = computeEmployeeSalarySummary(sampleEmployees[0], samplePayments, '2026-12');
  assert.equal(decSummary.monthlySalary, 12000);
  assert.equal(decSummary.paidAmount, 6000);
  assert.equal(decSummary.remainingAmount, 6000);
  assert.equal(decSummary.overpaidAmount, 0);
  assert.equal(decSummary.progressPercent, 50);
  assert.equal(decSummary.status, 'Partial');
  assert.equal(decSummary.installmentCount, 3);
  assert.equal(decSummary.lastPaymentDate, '2026-12-15');
  assert.deepEqual(decSummary.methodBreakdown, {
    bKash: 2000,
    Nagad: 1000,
    Rocket: 0,
    Bank: 0,
    Cash: 3000,
  });

  // November payment must not leak into December, and vice versa
  const novSummary = computeEmployeeSalarySummary(sampleEmployees[0], samplePayments, '2026-11');
  assert.equal(novSummary.paidAmount, 12000);
  assert.equal(novSummary.remainingAmount, 0);
  assert.equal(novSummary.status, 'Paid');
  assert.equal(novSummary.installmentCount, 1);
});

test('computeEmployeeSalarySummary handles Overpaid and Unpaid states', () => {
  const overpaidList: SalaryPayment[] = [
    ...samplePayments,
    {
      id: 'pay-extra',
      employeeId: 'emp-2',
      employeeName: 'Shanaz',
      salaryMonth: '2026-12',
      paymentDate: '2026-12-20',
      amount: 1500,
      method: 'Cash',
      createdAt: '2026-12-20T10:00:00.000Z',
    },
  ];
  const over = computeEmployeeSalarySummary(sampleEmployees[1], overpaidList, '2026-12');
  assert.equal(over.status, 'Overpaid');
  assert.equal(over.remainingAmount, 0);
  assert.equal(over.overpaidAmount, 1500);
  assert.equal(over.progressPercent, 100);

  const unpaid = computeEmployeeSalarySummary(sampleEmployees[2], samplePayments, '2026-12');
  assert.equal(unpaid.status, 'Unpaid');
  assert.equal(unpaid.paidAmount, 0);
  assert.equal(unpaid.remainingAmount, 7000);
});

test('computePayrollOverview excludes Inactive employees without payments and sums methods', () => {
  const overview = computePayrollOverview(sampleEmployees, samplePayments, '2026-12');
  assert.equal(overview.rows.length, 2); // Inactive Farhan has no Dec payment
  assert.equal(overview.totalBudget, 19000);
  assert.equal(overview.totalPaid, 13000);
  assert.equal(overview.totalRemaining, 6000);
  assert.equal(overview.partialCount, 1);
  assert.equal(overview.paidCount, 1);
  assert.equal(overview.unpaidCount, 0);
  assert.equal(overview.totalInstallments, 4);
  assert.deepEqual(overview.methodTotals, {
    bKash: 9000,
    Nagad: 1000,
    Rocket: 0,
    Bank: 0,
    Cash: 3000,
  });
  // Partial employee should sort before Paid employee
  assert.equal(overview.rows[0].employee.id, 'emp-1');
  assert.equal(overview.rows[1].employee.id, 'emp-2');
});

test('filterSalaryPayments filters by month, method, employee, and search query', () => {
  const bkashDec = filterSalaryPayments(samplePayments, {
    salaryMonth: '2026-12',
    method: 'bKash',
  });
  assert.equal(bkashDec.length, 2);

  const byTrx = filterSalaryPayments(samplePayments, {
    searchQuery: 'NG456',
  });
  assert.equal(byTrx.length, 1);
  assert.equal(byTrx[0].id, 'pay-2');

  const byEmp = filterSalaryPayments(samplePayments, {
    employeeId: 'emp-1',
    salaryMonth: '2026-12',
  });
  assert.equal(byEmp.length, 3);
  assert.equal(byEmp[0].id, 'pay-3'); // newest first
});

test('validateSalaryPaymentInput rejects invalid amounts and dates', () => {
  assert.equal(
    validateSalaryPaymentInput({
      employeeId: '',
      salaryMonth: '2026-12',
      paymentDate: '2026-12-19',
      amount: 2000,
      method: 'bKash',
    }).valid,
    false
  );
  assert.equal(
    validateSalaryPaymentInput({
      employeeId: 'emp-1',
      salaryMonth: '2026-12',
      paymentDate: '2026-12-19',
      amount: 0,
      method: 'bKash',
    }).valid,
    false
  );
  assert.equal(
    validateSalaryPaymentInput({
      employeeId: 'emp-1',
      salaryMonth: '2026-12',
      paymentDate: '2026-12-19',
      amount: -500,
      method: 'Nagad',
    }).valid,
    false
  );
  const ok = validateSalaryPaymentInput({
    employeeId: 'emp-1',
    salaryMonth: '2026-12',
    paymentDate: '2026-12-19',
    amount: '2,500',
    method: 'bKash',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.amount, 2500);
});

test('month helpers, quick presets, CSV export, statement text, and WhatsApp link work', () => {
  assert.equal(shiftSalaryMonth('2026-12', 1), '2027-01');
  assert.equal(shiftSalaryMonth('2026-01', -1), '2025-12');
  assert.equal(formatSalaryMonthLabel('2026-12'), 'December 2026');

  const presets = buildQuickAmountPresets(6000, 12000);
  assert.equal(presets.some((p) => p.amount === 2000), true);
  assert.equal(presets.some((p) => p.isFullDue && p.amount === 6000), true);

  const csv = buildSalaryPaymentsCsv(
    filterSalaryPayments(samplePayments, { salaryMonth: '2026-12' }),
    sampleEmployees,
    '2026-12'
  );
  assert.equal(csv.includes('BK123'), true);
  assert.equal(csv.includes('Nagad'), true);

  const summary = computeEmployeeSalarySummary(sampleEmployees[0], samplePayments, '2026-12');
  const statementUrl = 'https://staff.runbd.org/receipt/statement/emp-1?d=abc';
  const statement = buildEmployeeSalaryStatementText(summary, 'RunBD', statementUrl);
  assert.equal(statement.includes('RunBD'), true);
  assert.equal(statement.includes('বিকাশ'), true);
  assert.equal(statement.includes('TrxID: BK123'), true);
  assert.equal(statement.includes('বাকি আছে: ৳ 6,000'), true);
  assert.equal(statement.includes(statementUrl), true);

  const singleUrl = 'https://staff.runbd.org/receipt/pay-1?d=xyz';
  const singleText = buildSalaryPaymentReceiptText(samplePayments[0], summary, 'RunBD', singleUrl);
  assert.equal(singleText.includes('ডিজিটাল রসিদ দেখুন:'), true);
  assert.equal(singleText.includes(singleUrl), true);

  const wa = buildEmployeeWhatsAppReceiptUrl('01619184281', singleText);
  assert.ok(wa && wa.startsWith('https://wa.me/8801619184281?text='));
  assert.equal(wa.includes(encodeURIComponent(singleUrl)), true);
});

test('per-employee saved payout methods, account lookup, and USSD dial links work', () => {
  const empWithNumbers: Employee = {
    ...sampleEmployees[0],
    preferredPaymentMethod: 'Nagad',
    bkashNumber: '01711111111',
    nagadNumber: '01922222222',
    rocketNumber: '',
    bankAccount: 'DBBL 123.456.789',
  };

  assert.equal(getEmployeePreferredMethod(empWithNumbers), 'Nagad');
  assert.equal(getEmployeeAccountForMethod(empWithNumbers, 'bKash'), '01711111111');
  assert.equal(getEmployeeAccountForMethod(empWithNumbers, 'Nagad'), '01922222222');
  // Falls back to phone when dedicated MFS number is blank
  assert.equal(getEmployeeAccountForMethod(empWithNumbers, 'Rocket'), '01619184281');
  assert.equal(getEmployeeAccountForMethod(empWithNumbers, 'Bank'), 'DBBL 123.456.789');
  assert.equal(getEmployeeAccountForMethod(empWithNumbers, 'Cash'), '');

  // When no preferred method is explicitly set, infer first saved account
  const inferred = getEmployeePreferredMethod({
    preferredPaymentMethod: undefined,
    bkashNumber: '',
    nagadNumber: '01933333333',
  });
  assert.equal(inferred, 'Nagad');

  // USSD dial href encoding
  assert.equal(buildUssdDialHref(getPaymentMethodMeta('bKash').ussdCode), 'tel:*247%23');
  assert.equal(buildUssdDialHref(getPaymentMethodMeta('Nagad').ussdCode), 'tel:*167%23');
  assert.equal(buildUssdDialHref(getPaymentMethodMeta('Rocket').ussdCode), 'tel:*322%23');
  assert.equal(buildUssdDialHref(getPaymentMethodMeta('Cash').ussdCode), null);
});

test('findDuplicateTransactionPayment detects case/space-insensitive duplicates and ignores self when editing', () => {
  // Blank or whitespace-only TrxID never conflicts
  assert.equal(findDuplicateTransactionPayment(samplePayments, ''), null);
  assert.equal(findDuplicateTransactionPayment(samplePayments, '   '), null);

  // Matches existing payment regardless of case or spaces
  const dup = findDuplicateTransactionPayment(samplePayments, '  bk 123  ');
  assert.ok(dup);
  assert.equal(dup?.id, 'pay-1');

  // Excludes self during edit
  assert.equal(findDuplicateTransactionPayment(samplePayments, 'BK123', 'pay-1'), null);

  // Still catches conflict with a different row during edit
  const conflict = findDuplicateTransactionPayment(samplePayments, 'ng456', 'pay-1');
  assert.ok(conflict);
  assert.equal(conflict?.id, 'pay-2');
});

test('buildEmployeeSalarySheetTabName produces collision-free Google Sheets tab names within 100 chars', () => {
  assert.equal(
    buildEmployeeSalarySheetTabName('Sibly Sadik Shimul', 'emp-1234'),
    'Sibly Sadik Shimul - Salary'
  );
  // Strips forbidden Google Sheets characters and extra whitespace
  assert.equal(
    buildEmployeeSalarySheetTabName('  Rafiq:  Ahmed / [Dev]*?\\  ', 'emp-9999'),
    'Rafiq Ahmed Dev - Salary'
  );
  // Prevents double suffixing
  assert.equal(
    buildEmployeeSalarySheetTabName('Shanaz - Salary', 'emp-2222'),
    'Shanaz - Salary'
  );
  // Avoids reserved tab name collisions
  assert.equal(
    buildEmployeeSalarySheetTabName('Salary Payments', 'emp-abcd'),
    'Salary Payments (abcd) - Salary'
  );
  assert.equal(
    buildEmployeeSalarySheetTabName('Attendance', 'emp-5678'),
    'Attendance (5678) - Salary'
  );
  // Handles blank employee names cleanly
  assert.equal(buildEmployeeSalarySheetTabName('', 'emp-4321'), 'Employee 4321 - Salary');
  assert.equal(buildEmployeeSalarySheetTabName('   '), 'Employee - Salary');
  // Truncates long names cleanly while preserving the ' - Salary' suffix and <= 100 length
  const longName = 'A'.repeat(130);
  const longTab = buildEmployeeSalarySheetTabName(longName, 'emp-1');
  assert.ok(longTab.length <= 100);
  assert.ok(longTab.endsWith(' - Salary'));
});
