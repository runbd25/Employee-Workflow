import test from 'node:test';
import assert from 'node:assert/strict';
import { Employee, SalaryPayment } from '../types';
import { computeEmployeeSalarySummary } from './salaryUtils';
import {
  buildDigitalSalaryReceiptPayload,
  buildDigitalSalaryStatementPayload,
  buildSalaryReceiptUrl,
  buildSalaryStatementUrl,
  decodeReceiptToken,
  encodeReceiptToken,
  getReceiptTheme,
} from './salaryReceiptUtils';

const sampleEmployee: Employee = {
  id: 'emp-101',
  name: 'শিবলী সাদিক শিমুল',
  fatherName: 'Md. Secret Father',
  motherName: 'Mrs. Secret Mother',
  nid: '19922612345678901',
  role: 'Web Developer',
  department: 'Engineer',
  email: 'secret@example.com',
  phone: '01619184281',
  hiredDate: '2026-10-28',
  salary: 12000,
  address: 'Private Street 123, Dhaka',
  status: 'Active',
  avatarUrl: '',
};

const samplePayments: SalaryPayment[] = [
  {
    id: 'pay-9001',
    employeeId: 'emp-101',
    employeeName: 'শিবলী সাদিক শিমুল',
    salaryMonth: '2026-12',
    paymentDate: '2026-12-21',
    amount: 2000,
    method: 'bKash',
    accountNumber: '01619184281',
    transactionId: 'BL93K2X7P1',
    note: 'প্রথম কিস্তি পেমেন্ট',
    recordedBy: 'RunBD Admin',
    createdAt: '2026-12-21T10:00:00.000Z',
  },
  {
    id: 'pay-9002',
    employeeId: 'emp-101',
    employeeName: 'শিবলী সাদিক শিমুল',
    salaryMonth: '2026-12',
    paymentDate: '2026-12-23',
    amount: 3000,
    method: 'Nagad',
    accountNumber: '01619184281',
    transactionId: 'NG44K2X7P2',
    note: 'দ্বিতীয় কিস্তি',
    recordedBy: 'RunBD Admin',
    createdAt: '2026-12-23T10:00:00.000Z',
  },
];

test('single payment digital receipt token round-trips Bengali text and excludes private HR fields', () => {
  const summary = computeEmployeeSalarySummary(sampleEmployee, samplePayments, '2026-12');
  const payload = buildDigitalSalaryReceiptPayload(samplePayments[0], summary, 'RunBD');
  const token = encodeReceiptToken(payload);
  const decoded = decodeReceiptToken(token);

  assert.ok(decoded && decoded.kind === 'payment');
  assert.equal(decoded.employeeName, 'শিবলী সাদিক শিমুল');
  assert.equal(decoded.note, 'প্রথম কিস্তি পেমেন্ট');
  assert.equal(decoded.amount, 2000);
  assert.equal(decoded.method, 'bKash');
  assert.equal(decoded.transactionId, 'BL93K2X7P1');
  assert.equal(decoded.monthlySalary, 12000);
  assert.equal(decoded.paidAmount, 5000);
  assert.equal(decoded.remainingAmount, 7000);
  assert.equal(decoded.installmentCount, 2);

  // Privacy guard: sensitive HR fields must never be encoded into the shareable URL token
  const raw = JSON.stringify(decoded);
  assert.equal(raw.includes('19922612345678901'), false);
  assert.equal(raw.includes('Secret Father'), false);
  assert.equal(raw.includes('Secret Mother'), false);
  assert.equal(raw.includes('Private Street 123'), false);
  assert.equal(raw.includes('secret@example.com'), false);
});

test('monthly statement receipt token and public URLs build cleanly under staff.runbd.org', () => {
  const summary = computeEmployeeSalarySummary(sampleEmployee, samplePayments, '2026-12');
  const paymentUrl = buildSalaryReceiptUrl(samplePayments[0], summary, {
    portalOrigin: 'https://staff.runbd.org/',
    companyName: 'RunBD',
  });
  assert.ok(paymentUrl.startsWith('https://staff.runbd.org/receipt/pay-9001?d='));
  const payParsedUrl = new URL(paymentUrl);
  const payDecoded = decodeReceiptToken(payParsedUrl.searchParams.get('d'));
  assert.ok(payDecoded && payDecoded.kind === 'payment');
  assert.equal(payDecoded.id, 'pay-9001');

  const statementUrl = buildSalaryStatementUrl(summary, {
    portalOrigin: 'https://staff.runbd.org',
    companyName: 'RunBD',
  });
  assert.ok(statementUrl.startsWith('https://staff.runbd.org/receipt/statement/emp-101?d='));
  const stmtParsedUrl = new URL(statementUrl);
  const stmtDecoded = decodeReceiptToken(stmtParsedUrl.searchParams.get('d'));
  assert.ok(stmtDecoded && stmtDecoded.kind === 'statement');
  assert.equal(stmtDecoded.payments.length, 2);
  assert.equal(stmtDecoded.methodBreakdown.bKash, 2000);
  assert.equal(stmtDecoded.methodBreakdown.Nagad, 3000);
  assert.equal(stmtDecoded.remainingAmount, 7000);

  // Confirm zero private HR leakage in statement payload
  const stmtRaw = JSON.stringify(buildDigitalSalaryStatementPayload(summary, 'RunBD'));
  assert.equal(stmtRaw.includes('19922612345678901'), false);
  assert.equal(stmtRaw.includes('secret@example.com'), false);
});

test('decodeReceiptToken safely rejects empty, malformed, or invalid tokens and themes exist for all methods', () => {
  assert.equal(decodeReceiptToken(''), null);
  assert.equal(decodeReceiptToken(null), null);
  assert.equal(decodeReceiptToken('not-valid-base64!!!'), null);
  assert.equal(decodeReceiptToken(encodeReceiptToken({
    v: 1,
    kind: 'payment',
    id: 'bad',
    companyName: 'RunBD',
    employeeName: 'Test',
    employeeRole: '',
    employeeDepartment: '',
    salaryMonth: '2026-12',
    paymentDate: '2026-12-21',
    amount: 0,
    method: 'bKash',
    monthlySalary: 12000,
    paidAmount: 0,
    remainingAmount: 12000,
    overpaidAmount: 0,
    installmentCount: 0,
  })), null);

  assert.ok(getReceiptTheme('bKash').headerBgClass.includes('#E2136E'));
  assert.ok(getReceiptTheme('Nagad').headerBgClass.includes('#F6621C'));
  assert.ok(getReceiptTheme('Rocket').headerBgClass.includes('#8C3494'));
  assert.ok(getReceiptTheme('Bank').headerBgClass.includes('#0284C7'));
  assert.ok(getReceiptTheme('Cash').headerBgClass.includes('#059669'));
});
