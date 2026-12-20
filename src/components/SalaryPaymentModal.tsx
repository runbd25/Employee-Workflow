import React, { useState, useEffect, useMemo } from 'react';
import { Employee, PaymentMethod, SalaryPayment } from '../types';
import {
  PAYMENT_METHODS,
  buildQuickAmountPresets,
  buildUssdDialHref,
  computeEmployeeSalarySummary,
  createSalaryPaymentId,
  findDuplicateTransactionPayment,
  formatPaymentDateDisplay,
  formatSalaryMonthLabel,
  getEmployeeAccountForMethod,
  getEmployeePreferredMethod,
  getPaymentMethodMeta,
  validateSalaryPaymentInput,
} from '../utils/salaryUtils';
import { formatBDT } from '../utils/attendanceUtils';
import { getDateString } from '../data/initialData';
import { X, Save, Loader2, AlertCircle, Wallet, Calendar, Hash, Phone, FileText, Copy, Check, PhoneCall } from 'lucide-react';

interface SalaryPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: Employee[];
  allPayments: SalaryPayment[];
  defaultSalaryMonth: string;
  defaultEmployeeId?: string | null;
  paymentToEdit?: SalaryPayment | null;
  recordedBy?: string;
  isSaving?: boolean;
  onSave: (payment: SalaryPayment, isEdit: boolean) => Promise<void> | void;
}

export const SalaryPaymentModal: React.FC<SalaryPaymentModalProps> = ({
  isOpen,
  onClose,
  employees,
  allPayments,
  defaultSalaryMonth,
  defaultEmployeeId,
  paymentToEdit,
  recordedBy = 'RunBD Admin',
  isSaving = false,
  onSave,
}) => {
  const [employeeId, setEmployeeId] = useState<string>('');
  const [salaryMonth, setSalaryMonth] = useState<string>(defaultSalaryMonth);
  const [paymentDate, setPaymentDate] = useState<string>(getDateString(0));
  const [amountInput, setAmountInput] = useState<string>('');
  const [method, setMethod] = useState<PaymentMethod>('bKash');
  const [accountNumber, setAccountNumber] = useState<string>('');
  const [transactionId, setTransactionId] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [copiedAccount, setCopiedAccount] = useState<boolean>(false);

  const selectableEmployees = useMemo(() => {
    const active = employees.filter((e) => e.status !== 'Inactive');
    const pool = active.length > 0 ? active : employees;
    if (paymentToEdit && !pool.some((e) => e.id === paymentToEdit.employeeId)) {
      const match = employees.find((e) => e.id === paymentToEdit.employeeId);
      if (match) return [match, ...pool];
    }
    return pool.slice().sort((a, b) => a.name.localeCompare(b.name));
  }, [employees, paymentToEdit]);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');

    if (paymentToEdit) {
      setEmployeeId(paymentToEdit.employeeId);
      setSalaryMonth(paymentToEdit.salaryMonth);
      setPaymentDate(paymentToEdit.paymentDate);
      setAmountInput(String(paymentToEdit.amount));
      setMethod(paymentToEdit.method);
      setAccountNumber(paymentToEdit.accountNumber || '');
      setTransactionId(paymentToEdit.transactionId || '');
      setNote(paymentToEdit.note || '');
      return;
    }

    const initialEmpId =
      (defaultEmployeeId && employees.some((e) => e.id === defaultEmployeeId)
        ? defaultEmployeeId
        : selectableEmployees[0]?.id) || '';
    const initialEmp = employees.find((e) => e.id === initialEmpId);
    const initialMethod = getEmployeePreferredMethod(initialEmp);
    setEmployeeId(initialEmpId);
    setSalaryMonth(defaultSalaryMonth);
    setPaymentDate(getDateString(0));
    setAmountInput('');
    setMethod(initialMethod);
    setAccountNumber(getEmployeeAccountForMethod(initialEmp, initialMethod));
    setTransactionId('');
    setNote('');
    setCopiedAccount(false);
  }, [isOpen, paymentToEdit, defaultEmployeeId, defaultSalaryMonth, employees, selectableEmployees]);

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === employeeId) || null,
    [employees, employeeId]
  );

  // Exclude the edited payment when calculating current baseline paid/remaining
  const baselinePayments = useMemo(
    () =>
      paymentToEdit
        ? allPayments.filter((p) => p.id !== paymentToEdit.id)
        : allPayments,
    [allPayments, paymentToEdit]
  );

  const currentSummary = useMemo(() => {
    if (!selectedEmployee) return null;
    return computeEmployeeSalarySummary(selectedEmployee, baselinePayments, salaryMonth);
  }, [selectedEmployee, baselinePayments, salaryMonth]);

  const numericDraft = useMemo(() => {
    const clean = Number(String(amountInput).replace(/[,৳\s]/g, ''));
    return Number.isFinite(clean) && clean > 0 ? Math.round(clean) : 0;
  }, [amountInput]);

  const quickPresets = useMemo(() => {
    if (!currentSummary) return buildQuickAmountPresets(0, 0);
    return buildQuickAmountPresets(currentSummary.remainingAmount, currentSummary.monthlySalary);
  }, [currentSummary]);

  const projectedPaid = (currentSummary?.paidAmount ?? 0) + numericDraft;
  const projectedRemaining = currentSummary
    ? Math.max(0, currentSummary.monthlySalary - projectedPaid)
    : 0;
  const projectedOverpaid = currentSummary
    ? Math.max(0, projectedPaid - currentSummary.monthlySalary)
    : 0;

  const methodMeta = getPaymentMethodMeta(method);
  const ussdHref = buildUssdDialHref(methodMeta.ussdCode);
  const duplicateTrxMatch = useMemo(
    () => findDuplicateTransactionPayment(allPayments, transactionId, paymentToEdit?.id),
    [allPayments, transactionId, paymentToEdit?.id]
  );

  if (!isOpen) return null;

  const handleEmployeeChange = (nextId: string) => {
    setEmployeeId(nextId);
    const nextEmp = employees.find((e) => e.id === nextId);
    const preferredMethod = getEmployeePreferredMethod(nextEmp);
    setMethod(preferredMethod);
    setAccountNumber(getEmployeeAccountForMethod(nextEmp, preferredMethod));
    setCopiedAccount(false);
    setErrorMsg('');
  };

  const handleMethodChange = (nextMethod: PaymentMethod) => {
    setMethod(nextMethod);
    setCopiedAccount(false);
    if (nextMethod === 'Cash') {
      setAccountNumber('');
      return;
    }
    const savedForMethod = getEmployeeAccountForMethod(selectedEmployee, nextMethod);
    if (savedForMethod) {
      setAccountNumber(savedForMethod);
    } else if (nextMethod === 'Bank') {
      setAccountNumber('');
    }
  };

  const handleCopyAccountNumber = async () => {
    const clean = accountNumber.trim();
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(clean);
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      setErrorMsg('Could not copy number. Please copy it manually.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const validation = validateSalaryPaymentInput({
      employeeId,
      salaryMonth,
      paymentDate,
      amount: amountInput,
      method,
    });

    if (!validation.valid) {
      setErrorMsg(validation.error || 'Please check the payment details.');
      return;
    }

    if (duplicateTrxMatch) {
      setErrorMsg(
        `Duplicate TrxID "${transactionId.trim()}" already recorded for ${duplicateTrxMatch.employeeName} on ${formatPaymentDateDisplay(duplicateTrxMatch.paymentDate)} (${formatBDT(duplicateTrxMatch.amount)}).`
      );
      return;
    }

    const emp = employees.find((item) => item.id === employeeId);
    const record: SalaryPayment = {
      id: paymentToEdit ? paymentToEdit.id : createSalaryPaymentId(),
      employeeId,
      employeeName: emp?.name || paymentToEdit?.employeeName || 'Employee',
      salaryMonth: salaryMonth.trim(),
      paymentDate: paymentDate.trim(),
      amount: validation.amount,
      method,
      accountNumber: accountNumber.trim(),
      transactionId: transactionId.trim(),
      note: note.trim(),
      createdAt: paymentToEdit ? paymentToEdit.createdAt : new Date().toISOString(),
      recordedBy: paymentToEdit?.recordedBy || recordedBy,
    };

    try {
      await onSave(record, Boolean(paymentToEdit));
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save payment.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={paymentToEdit ? 'Edit salary payment' : 'Record salary payment'}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div className="bg-white rounded-xl shadow-xl border border-slate-200/80 max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-slate-50/80 border-b border-slate-200/80 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200/80 text-indigo-600 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900 truncate">
                {paymentToEdit ? 'Edit Salary Payment' : 'Record Salary Payment'}
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                Track partial or full installments (bKash, Nagad, Rocket, Bank, Cash)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close salary payment modal"
            className="w-8 h-8 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="flex items-center gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Employee & Month Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="salary-employee"
                className="text-xs font-semibold text-slate-700 block"
              >
                Employee
              </label>
              <select
                id="salary-employee"
                value={employeeId}
                disabled={Boolean(paymentToEdit)}
                onChange={(e) => handleEmployeeChange(e.target.value)}
                className="w-full h-9 bg-slate-50 disabled:opacity-70 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg px-3 text-sm text-slate-900 outline-none"
              >
                {selectableEmployees.length === 0 && <option value="">No employees available</option>}
                {selectableEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} — {formatBDT(emp.salary)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="salary-month"
                className="text-xs font-semibold text-slate-700 block"
              >
                Salary Month (যে মাসের বেতন)
              </label>
              <input
                id="salary-month"
                type="month"
                value={salaryMonth}
                onChange={(e) => setSalaryMonth(e.target.value)}
                className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg px-3 text-sm font-mono tabular-nums text-slate-900 outline-none"
              />
            </div>
          </div>

          {/* Current Month Balance Strip */}
          {currentSummary && (
            <div className="rounded-lg border border-slate-200/80 bg-slate-50/80 p-3 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-[11px] font-medium text-slate-500">Monthly Salary</p>
                <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                  {formatBDT(currentSummary.monthlySalary)}
                </p>
              </div>
              <div className="border-x border-slate-200/80">
                <p className="text-[11px] font-medium text-emerald-700">Already Paid</p>
                <p className="text-sm font-bold text-emerald-700 tabular-nums mt-0.5">
                  {formatBDT(currentSummary.paidAmount)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-amber-700">Remaining Due</p>
                <p className="text-sm font-bold text-amber-700 tabular-nums mt-0.5">
                  {formatBDT(currentSummary.remainingAmount)}
                </p>
              </div>
            </div>
          )}

          {/* Amount & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="salary-amount"
                className="text-xs font-semibold text-slate-700 block"
              >
                Amount Paid (৳ BDT)
              </label>
              <div className="relative">
                <span className="text-slate-500 font-bold text-sm absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  ৳
                </span>
                <input
                  id="salary-amount"
                  type="number"
                  min={1}
                  step={1}
                  placeholder="e.g. 2000"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setErrorMsg('');
                  }}
                  className="w-full h-10 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg pl-8 pr-3 text-base font-bold tabular-nums text-slate-900 outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="salary-payment-date"
                className="text-xs font-semibold text-slate-700 block"
              >
                Payment Date (তারিখ)
              </label>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="salary-payment-date"
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full h-10 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg pl-9 pr-3 text-sm font-mono tabular-nums text-slate-900 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Quick Amount Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            {quickPresets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setAmountInput(String(preset.amount));
                  setErrorMsg('');
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer tabular-nums ${
                  numericDraft === preset.amount
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : preset.isFullDue
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Payment Method Selector */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 block">
              Payment Method (পেমেন্ট মাধ্যম)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {PAYMENT_METHODS.map((pm) => {
                const isSelected = method === pm.value;
                return (
                  <button
                    key={pm.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleMethodChange(pm.value)}
                    className={`px-2.5 py-2 rounded-lg border text-center transition-colors cursor-pointer ${
                      isSelected
                        ? pm.activeButtonClass
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="block text-xs font-semibold leading-tight">{pm.label}</span>
                    <span
                      className={`block text-[10px] mt-0.5 leading-tight ${
                        isSelected ? 'text-white/90' : 'text-slate-400'
                      }`}
                    >
                      {pm.labelBn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Account Number & TrxID */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="salary-account"
                className="text-xs font-semibold text-slate-700 block"
              >
                {method === 'Cash'
                  ? 'Receiver / Handed To'
                  : method === 'Bank'
                    ? 'Bank Account No.'
                    : `${method} Number`}
                <span className="text-slate-400 font-normal"> (optional)</span>
              </label>
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1 min-w-0">
                  <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="salary-account"
                    type="text"
                    placeholder={methodMeta.requiresAccountHint}
                    value={accountNumber}
                    onChange={(e) => {
                      setAccountNumber(e.target.value);
                      setCopiedAccount(false);
                    }}
                    className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg pl-9 pr-3 text-xs sm:text-sm font-mono tabular-nums text-slate-900 outline-none"
                  />
                </div>
                {method !== 'Cash' && accountNumber.trim() && (
                  <button
                    type="button"
                    onClick={() => void handleCopyAccountNumber()}
                    aria-label="Copy payout number"
                    title="Copy number"
                    className={`h-9 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                      copiedAccount
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {copiedAccount ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span className="hidden sm:inline">{copiedAccount ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>
              {method !== 'Cash' && ussdHref && (
                <div className="pt-0.5">
                  <a
                    href={ussdHref}
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded border transition-colors ${methodMeta.chipClass} hover:opacity-90`}
                  >
                    <PhoneCall className="w-3 h-3" />
                    <span>Dial {method} ({methodMeta.ussdCode})</span>
                  </a>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="salary-trxid"
                className="text-xs font-semibold text-slate-700 block"
              >
                {method === 'Cash' ? 'Voucher / Slip Ref' : 'TrxID / Reference'}
                <span className="text-slate-400 font-normal"> (optional)</span>
              </label>
              <div className="relative">
                <Hash className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="salary-trxid"
                  type="text"
                  placeholder={methodMeta.requiresTrxHint}
                  value={transactionId}
                  onChange={(e) => {
                    setTransactionId(e.target.value);
                    setErrorMsg('');
                  }}
                  aria-invalid={Boolean(duplicateTrxMatch)}
                  className={`w-full h-9 bg-slate-50 border rounded-lg pl-9 pr-3 text-xs sm:text-sm font-mono text-slate-900 outline-none focus:bg-white ${
                    duplicateTrxMatch
                      ? 'border-rose-400 focus:border-rose-500 bg-rose-50/40'
                      : 'border-slate-200 focus:border-indigo-500'
                  }`}
                />
              </div>
              {duplicateTrxMatch && (
                <p
                  role="alert"
                  className="text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-2 py-1 leading-snug"
                >
                  Duplicate TrxID! Already used for {duplicateTrxMatch.employeeName} (
                  {formatPaymentDateDisplay(duplicateTrxMatch.paymentDate)},{' '}
                  {formatBDT(duplicateTrxMatch.amount)}).
                </p>
              )}
            </div>

            {method !== 'Cash' && ussdHref && (
              <p className="sm:col-span-2 text-[11px] text-slate-400 -mt-1">
                Web browsers cannot pre-fill inside {method} apps automatically — copy the number or dial {methodMeta.ussdCode}, then paste the TrxID here.
              </p>
            )}
          </div>

          {/* Note */}
          <div className="space-y-1.5">
            <label htmlFor="salary-note" className="text-xs font-semibold text-slate-700 block">
              Note / Installment Label <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <div className="relative">
              <FileText className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="salary-note"
                type="text"
                placeholder="e.g. 2nd installment, advance, final clearance"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg pl-9 pr-3 text-xs sm:text-sm text-slate-900 outline-none"
              />
            </div>
          </div>

          {/* Live Projected Balance Preview */}
          {currentSummary && numericDraft > 0 && (
            <div
              className={`rounded-lg border px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 tabular-nums ${
                projectedOverpaid > 0
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : projectedRemaining === 0 && currentSummary.monthlySalary > 0
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-indigo-50 border-indigo-200 text-indigo-800'
              }`}
            >
              <span>
                After this payment ({formatSalaryMonthLabel(salaryMonth)}):{' '}
                <strong>
                  Paid {formatBDT(projectedPaid)} / {formatBDT(currentSummary.monthlySalary)}
                </strong>
              </span>
              <span className="font-semibold">
                {projectedOverpaid > 0
                  ? `Overpaid by ${formatBDT(projectedOverpaid)}`
                  : projectedRemaining === 0 && currentSummary.monthlySalary > 0
                    ? 'Fully Paid ✓'
                    : `Remaining ${formatBDT(projectedRemaining)}`}
              </span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || selectableEmployees.length === 0 || Boolean(duplicateTrxMatch)}
              className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{paymentToEdit ? 'Update Payment' : 'Save Payment'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
