import React, { useState, useMemo } from 'react';
import {
  CompanySettings,
  Employee,
  PaymentMethod,
  SalaryPayment,
} from '../types';
import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_ORDER,
  SalaryMonthStatus,
  buildEmployeeSalarySheetTabName,
  buildEmployeeSalaryStatementText,
  buildEmployeeWhatsAppReceiptUrl,
  buildSalaryPaymentReceiptText,
  buildSalaryPaymentsCsv,
  computeEmployeeSalarySummary,
  computePayrollOverview,
  filterSalaryPayments,
  formatPaymentDateDisplay,
  formatSalaryMonthLabel,
  getCurrentSalaryMonth,
  getPaymentMethodMeta,
  shiftSalaryMonth,
} from '../utils/salaryUtils';
import { formatBDT } from '../utils/attendanceUtils';
import { normalizePublicPortalOrigin } from '../services/auth';
import {
  DecodedReceiptData,
  buildDigitalSalaryReceiptPayload,
  buildDigitalSalaryStatementPayload,
  buildSalaryReceiptUrl,
  buildSalaryStatementUrl,
} from '../utils/salaryReceiptUtils';
import { EmployeeAvatar } from './EmployeeAvatar';
import { SalaryPaymentModal } from './SalaryPaymentModal';
import { SalaryReceiptPage } from './SalaryReceiptPage';
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  History,
  Users,
  Wallet,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Edit3,
  Trash2,
  Copy,
  Check,
  MessageCircle,
  ArrowLeft,
  Printer,
  X,
  FileSpreadsheet,
  Loader2,
  ReceiptText,
  Link2,
} from 'lucide-react';

interface SalaryViewProps {
  employees: Employee[];
  salaryPayments: SalaryPayment[];
  companySettings: CompanySettings;
  selectedEmployeeId?: string | null;
  onSelectEmployeeId: (employeeId: string | null) => void;
  globalSearchQuery?: string;
  adminName?: string;
  isSaving?: boolean;
  googleSheetsConfigured?: boolean;
  isSyncingTabs?: boolean;
  onSyncAllSalaryTabs?: () => Promise<void> | void;
  onSyncEmployeeSalaryTab?: (employee: Employee) => Promise<void> | void;
  onSavePayment: (payment: SalaryPayment, isEdit: boolean) => Promise<void> | void;
  onDeletePayment: (paymentId: string) => Promise<void> | void;
  showToast: (message: string, type?: 'success' | 'error') => void;
  embedded?: boolean;
}

export const SalaryView: React.FC<SalaryViewProps> = ({
  employees,
  salaryPayments,
  companySettings,
  selectedEmployeeId,
  onSelectEmployeeId,
  globalSearchQuery = '',
  adminName = 'RunBD Admin',
  isSaving = false,
  googleSheetsConfigured = false,
  isSyncingTabs = false,
  onSyncAllSalaryTabs,
  onSyncEmployeeSalaryTab,
  onSavePayment,
  onDeletePayment,
  showToast,
  embedded = false,
}) => {
  const [salaryMonth, setSalaryMonth] = useState<string>(() => getCurrentSalaryMonth());
  const [activeSection, setActiveSection] = useState<'employees' | 'history'>('employees');
  const [localSearch, setLocalSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'All' | SalaryMonthStatus>('All');
  const [methodFilter, setMethodFilter] = useState<'All' | PaymentMethod>('All');

  // Modal & inline delete state
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [modalEmployeeId, setModalEmployeeId] = useState<string | null>(null);
  const [paymentToEdit, setPaymentToEdit] = useState<SalaryPayment | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [receiptPreview, setReceiptPreview] = useState<{
    data: DecodedReceiptData;
    url: string;
    whatsappUrl: string | null;
  } | null>(null);

  const portalOrigin = normalizePublicPortalOrigin(companySettings.publicPortalUrl);
  const effectiveSearch = (localSearch || globalSearchQuery).trim().toLowerCase();

  const overview = useMemo(
    () => computePayrollOverview(employees, salaryPayments, salaryMonth),
    [employees, salaryPayments, salaryMonth]
  );

  const empById = useMemo(
    () => new Map(employees.map((e) => [e.id, e])),
    [employees]
  );

  const selectedEmployee = useMemo(
    () => (selectedEmployeeId ? empById.get(selectedEmployeeId) || null : null),
    [selectedEmployeeId, empById]
  );

  const selectedEmployeeSummary = useMemo(() => {
    if (!selectedEmployee) return null;
    return computeEmployeeSalarySummary(selectedEmployee, salaryPayments, salaryMonth);
  }, [selectedEmployee, salaryPayments, salaryMonth]);

  const filteredEmployeeRows = useMemo(() => {
    return overview.rows.filter((row) => {
      const matchesStatus = statusFilter === 'All' || row.status === statusFilter;
      const matchesMethod =
        methodFilter === 'All' || row.methodBreakdown[methodFilter] > 0;
      const matchesSearch =
        !effectiveSearch ||
        row.employee.name.toLowerCase().includes(effectiveSearch) ||
        row.employee.role.toLowerCase().includes(effectiveSearch) ||
        row.employee.department.toLowerCase().includes(effectiveSearch);
      return matchesStatus && matchesMethod && matchesSearch;
    });
  }, [overview.rows, statusFilter, methodFilter, effectiveSearch]);

  const filteredHistory = useMemo(
    () =>
      filterSalaryPayments(salaryPayments, {
        salaryMonth,
        method: methodFilter,
        searchQuery: effectiveSearch,
      }),
    [salaryPayments, salaryMonth, methodFilter, effectiveSearch]
  );

  const openNewPaymentModal = (empId?: string | null) => {
    setPaymentToEdit(null);
    setModalEmployeeId(empId ?? selectedEmployeeId ?? null);
    setIsModalOpen(true);
  };

  const openEditPaymentModal = (payment: SalaryPayment) => {
    setPaymentToEdit(payment);
    setModalEmployeeId(payment.employeeId);
    setIsModalOpen(true);
  };

  const handleCopy = async (key: string, text: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 2200);
      showToast(successMessage, 'success');
    } catch {
      showToast('Unable to copy to clipboard.', 'error');
    }
  };

  const downloadCsvFile = (csvText: string, filename: string) => {
    const blob = new Blob([`\uFEFF${csvText}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportMonthCsv = () => {
    const monthPayments = filterSalaryPayments(salaryPayments, { salaryMonth });
    const csv = buildSalaryPaymentsCsv(monthPayments, employees, salaryMonth);
    downloadCsvFile(csv, `runbd_salary_${salaryMonth}.csv`);
    showToast(`Exported ${formatSalaryMonthLabel(salaryMonth)} salary history CSV.`, 'success');
  };

  const handleExportEmployeeCsv = () => {
    if (!selectedEmployeeSummary) return;
    const csv = buildSalaryPaymentsCsv(
      selectedEmployeeSummary.payments,
      employees,
      salaryMonth
    );
    const safeName = selectedEmployeeSummary.employee.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_');
    downloadCsvFile(csv, `runbd_salary_${safeName}_${salaryMonth}.csv`);
    showToast(`Exported ${selectedEmployeeSummary.employee.name}'s salary CSV.`, 'success');
  };

  const statusBadgeClass = (status: SalaryMonthStatus) => {
    if (status === 'Paid') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'Partial') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    if (status === 'Overpaid') return 'bg-amber-50 text-amber-700 border-amber-200';
    if (status === 'Unpaid') return 'bg-rose-50 text-rose-700 border-rose-200';
    return 'bg-slate-100 text-slate-600 border-slate-200';
  };

  const progressBarClass = (status: SalaryMonthStatus) => {
    if (status === 'Paid') return 'bg-emerald-500';
    if (status === 'Overpaid') return 'bg-amber-500';
    if (status === 'Partial') return 'bg-indigo-600';
    return 'bg-slate-200';
  };

  const monthControls = (
    <div className="inline-flex items-center bg-white border border-slate-200 rounded-lg h-9 overflow-hidden shrink-0">
      <button
        type="button"
        onClick={() => setSalaryMonth((m) => shiftSalaryMonth(m, -1))}
        aria-label="Previous month"
        className="w-8 h-full flex items-center justify-center text-slate-500 hover:bg-slate-50 hover:text-slate-900 cursor-pointer border-r border-slate-200"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <input
        type="month"
        aria-label="Select salary month"
        value={salaryMonth}
        onChange={(e) => {
          if (/^\d{4}-\d{2}$/.test(e.target.value)) {
            setSalaryMonth(e.target.value);
          }
        }}
        className="px-2.5 h-full text-xs sm:text-sm font-medium text-slate-800 bg-transparent outline-none tabular-nums cursor-pointer"
      />
      <button
        type="button"
        onClick={() => setSalaryMonth((m) => shiftSalaryMonth(m, 1))}
        aria-label="Next month"
        className="w-8 h-full flex items-center justify-center text-slate-500 hover:bg-slate-50 hover:text-slate-900 cursor-pointer border-l border-slate-200"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );

  // INDIVIDUAL EMPLOYEE SALARY LEDGER (/salary/<employeeId>)
  if (selectedEmployee && selectedEmployeeSummary) {
    const statementUrl = buildSalaryStatementUrl(selectedEmployeeSummary, {
      portalOrigin,
      companyName: companySettings.companyName,
    });
    const statementText = buildEmployeeSalaryStatementText(
      selectedEmployeeSummary,
      companySettings.companyName,
      statementUrl
    );
    const statementWaUrl = buildEmployeeWhatsAppReceiptUrl(
      selectedEmployee.phone,
      statementText
    );
    const salarySheetTabName = buildEmployeeSalarySheetTabName(
      selectedEmployee.name,
      selectedEmployee.id
    );

    return (
      <div className={embedded ? 'space-y-5 sm:space-y-6' : 'p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6'}>
        {/* Back + Actions Header */}
        <div className="space-y-3 pb-5 border-b border-slate-200/80 print:border-slate-300">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <button
                type="button"
                onClick={() => onSelectEmployeeId(null)}
                aria-label="Back to all employees salary summary"
                className="mt-0.5 w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 flex items-center justify-center cursor-pointer shrink-0 print:hidden"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <EmployeeAvatar
                name={selectedEmployee.name}
                avatarUrl={selectedEmployee.avatarUrl}
                sizeClass="w-12 h-12"
                textSizeClass="text-base"
                className="border border-slate-200 shrink-0"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg sm:text-xl font-semibold text-slate-900 tracking-tight truncate">
                    {selectedEmployee.name}
                  </h2>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${statusBadgeClass(
                      selectedEmployeeSummary.status
                    )}`}
                  >
                    {selectedEmployeeSummary.status}
                  </span>
                  <span
                    title={`Google Sheets Tab: ${salarySheetTabName}`}
                    className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md border border-emerald-200 bg-emerald-50/70 text-emerald-700 max-w-full truncate print:hidden"
                  >
                    <FileSpreadsheet className="w-3 h-3 shrink-0" />
                    <span className="truncate">Tab: {salarySheetTabName}</span>
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedEmployee.role} · {selectedEmployee.department} ·{' '}
                  {formatSalaryMonthLabel(salaryMonth)} Salary Ledger
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
              {monthControls}
              <button
                type="button"
                onClick={() => openNewPaymentModal(selectedEmployee.id)}
                className="h-9 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Record Payment</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 md:pl-12 print:hidden">
            <button
              type="button"
              onClick={() =>
                setReceiptPreview({
                  data: buildDigitalSalaryStatementPayload(
                    selectedEmployeeSummary,
                    companySettings.companyName
                  ),
                  url: statementUrl,
                  whatsappUrl: statementWaUrl,
                })
              }
              className="h-8 px-3 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ReceiptText className="w-3.5 h-3.5" />
              <span>View Statement</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void handleCopy('statement-link', statementUrl, 'Statement link copied!')
              }
              className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copiedKey === 'statement-link' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Link2 className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>{copiedKey === 'statement-link' ? 'Link Copied' : 'Copy Link'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void handleCopy('statement', statementText, 'Salary statement copied!')
              }
              className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copiedKey === 'statement' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>{copiedKey === 'statement' ? 'Copied' : 'Copy Text'}</span>
            </button>
            {statementWaUrl && (
              <a
                href={statementWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-8 px-3 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
            )}
            {onSyncEmployeeSalaryTab && (
              <button
                type="button"
                onClick={() => void onSyncEmployeeSalaryTab(selectedEmployee)}
                disabled={isSyncingTabs || !googleSheetsConfigured}
                className="h-8 px-3 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed text-emerald-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {isSyncingTabs ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                )}
                <span>{isSyncingTabs ? 'Syncing...' : 'Sync Sheet Tab'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportEmployeeCsv}
              className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Employee KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-1">
            <p className="text-xs font-medium text-slate-500">Monthly Salary</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
              {formatBDT(selectedEmployeeSummary.monthlySalary)}
            </p>
          </div>
          <div className="bg-white border border-emerald-200/80 rounded-xl p-4 space-y-1">
            <p className="text-xs font-medium text-emerald-700">Paid This Month</p>
            <p className="text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums">
              {formatBDT(selectedEmployeeSummary.paidAmount)}
            </p>
          </div>
          <div className="bg-white border border-amber-200/80 rounded-xl p-4 space-y-1">
            <p className="text-xs font-medium text-amber-700">
              {selectedEmployeeSummary.overpaidAmount > 0 ? 'Overpaid' : 'Remaining Due'}
            </p>
            <p className="text-xl sm:text-2xl font-bold text-amber-700 tabular-nums">
              {formatBDT(
                selectedEmployeeSummary.overpaidAmount > 0
                  ? selectedEmployeeSummary.overpaidAmount
                  : selectedEmployeeSummary.remainingAmount
              )}
            </p>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-1">
            <p className="text-xs font-medium text-slate-500">Installments</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
              {selectedEmployeeSummary.installmentCount}
            </p>
          </div>
        </div>

        {/* Progress + Method Breakdown */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-800">
              {formatSalaryMonthLabel(salaryMonth)} Payment Progress
            </span>
            <span className="font-bold text-slate-900 tabular-nums">
              {selectedEmployeeSummary.progressPercent}% settled
            </span>
          </div>
          <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${progressBarClass(
                selectedEmployeeSummary.status
              )}`}
              style={{ width: `${selectedEmployeeSummary.progressPercent}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {PAYMENT_METHOD_ORDER.map((m) => {
              const amount = selectedEmployeeSummary.methodBreakdown[m];
              if (amount <= 0) return null;
              const meta = getPaymentMethodMeta(m);
              return (
                <span
                  key={m}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border tabular-nums ${meta.chipClass}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                  {meta.label} ({meta.labelBn}): {formatBDT(amount)}
                </span>
              );
            })}
          </div>
        </div>

        {/* Installment History Table */}
        <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Installment History ({selectedEmployeeSummary.payments.length})
            </h3>
            <span className="text-xs text-slate-500">
              {formatSalaryMonthLabel(salaryMonth)}
            </span>
          </div>

          {selectedEmployeeSummary.payments.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <Wallet className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  No installments recorded for {formatSalaryMonthLabel(salaryMonth)}
                </p>
                <p className="text-xs text-slate-500">
                  Record partial or full payouts via bKash, Nagad, Rocket, Bank, or Cash.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openNewPaymentModal(selectedEmployee.id)}
                className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer print:hidden"
              >
                <Plus className="w-4 h-4" />
                <span>Record First Installment</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Method</th>
                    <th className="py-2.5 px-4">Account / TrxID</th>
                    <th className="py-2.5 px-4">Note</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 px-4 text-right print:hidden">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {selectedEmployeeSummary.payments.map((p) => {
                    const meta = getPaymentMethodMeta(p.method);
                    const receiptUrl = buildSalaryReceiptUrl(p, selectedEmployeeSummary, {
                      portalOrigin,
                      companyName: companySettings.companyName,
                    });
                    const receiptText = buildSalaryPaymentReceiptText(
                      p,
                      selectedEmployeeSummary,
                      companySettings.companyName,
                      receiptUrl
                    );
                    const receiptWa = buildEmployeeWhatsAppReceiptUrl(
                      selectedEmployee.phone,
                      receiptText
                    );
                    const isDeleting = confirmDeleteId === p.id;
                    const linkKey = `rec-link-${p.id}`;

                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-900 tabular-nums">
                          {formatPaymentDateDisplay(p.paymentDate)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md border ${meta.badgeClass}`}
                          >
                            {meta.label} · {meta.labelBn}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs font-mono text-slate-600 tabular-nums">
                          <div>{p.accountNumber || '—'}</div>
                          {p.transactionId && (
                            <div className="text-[11px] text-slate-400">
                              TrxID: {p.transactionId}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 max-w-[220px] truncate">
                          {p.note || '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatBDT(p.amount)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap print:hidden">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setReceiptPreview({
                                  data: buildDigitalSalaryReceiptPayload(
                                    p,
                                    selectedEmployeeSummary,
                                    companySettings.companyName
                                  ),
                                  url: receiptUrl,
                                  whatsappUrl: receiptWa,
                                })
                              }
                              title="Preview digital receipt"
                              aria-label={`Preview digital receipt for ${formatBDT(p.amount)}`}
                              className="w-7 h-7 rounded-md hover:bg-pink-50 text-slate-500 hover:text-[#E2136E] flex items-center justify-center cursor-pointer"
                            >
                              <ReceiptText className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopy(linkKey, receiptUrl, 'Digital receipt link copied!')
                              }
                              title="Copy digital receipt link"
                              aria-label={`Copy receipt link for ${formatBDT(p.amount)}`}
                              className="w-7 h-7 rounded-md hover:bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center cursor-pointer"
                            >
                              {copiedKey === linkKey ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Link2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                            {receiptWa && (
                              <a
                                href={receiptWa}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Send receipt & link on WhatsApp"
                                aria-label={`Send WhatsApp receipt for ${formatBDT(p.amount)}`}
                                className="w-7 h-7 rounded-md hover:bg-emerald-50 text-emerald-600 flex items-center justify-center cursor-pointer"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditPaymentModal(p)}
                              aria-label={`Edit payment of ${formatBDT(p.amount)}`}
                              className="w-7 h-7 rounded-md hover:bg-indigo-50 text-slate-500 hover:text-indigo-600 flex items-center justify-center cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {isDeleting ? (
                              <div className="inline-flex items-center gap-1 ml-1">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeletePayment(p.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  Yes
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1 rounded bg-slate-100 text-slate-600 text-[11px] font-medium cursor-pointer"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(p.id)}
                                aria-label={`Delete payment of ${formatBDT(p.amount)}`}
                                className="w-7 h-7 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <SalaryPaymentModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setPaymentToEdit(null);
          }}
          employees={employees}
          allPayments={salaryPayments}
          defaultSalaryMonth={salaryMonth}
          defaultEmployeeId={modalEmployeeId}
          paymentToEdit={paymentToEdit}
          recordedBy={adminName}
          isSaving={isSaving}
          onSave={onSavePayment}
        />

        {receiptPreview && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Digital salary receipt preview"
            className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:bg-white print:p-0"
            onClick={() => setReceiptPreview(null)}
          >
            <div
              className="relative w-full max-w-[440px] my-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-label="Close receipt preview"
                onClick={() => setReceiptPreview(null)}
                className="absolute -top-3 -right-2 z-20 w-8 h-8 rounded-full bg-white shadow-md border border-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center cursor-pointer print:hidden"
              >
                <X className="w-4 h-4" />
              </button>
              <SalaryReceiptPage
                data={receiptPreview.data}
                receiptUrl={receiptPreview.url}
                whatsappUrl={receiptPreview.whatsappUrl}
                embedded
                onNotify={showToast}
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  // MAIN SALARY & PAYOUTS OVERVIEW (/salary)
  return (
    <div className={embedded ? 'space-y-5 sm:space-y-6' : 'p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6'}>
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 sm:gap-4 pb-5 border-b border-slate-200/80">
        <div className="space-y-1 min-w-0">
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">
            Salary &amp; Installment Payouts
          </h2>
          <p className="text-xs text-slate-500">
            Track partial or full salaries paid via bKash, Nagad, Rocket, Bank, or Cash
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {monthControls}
          {onSyncAllSalaryTabs && (
            <button
              type="button"
              onClick={() => void onSyncAllSalaryTabs()}
              disabled={employees.length === 0 || isSyncingTabs || !googleSheetsConfigured}
              className="h-9 px-3 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed text-emerald-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isSyncingTabs ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5" />
              )}
              <span>
                {isSyncingTabs ? 'Syncing Tabs...' : `Sync Salary Tabs (${employees.length})`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportMonthCsv}
            className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">CSV</span>
          </button>
          <button
            type="button"
            onClick={() => openNewPaymentModal(null)}
            className="h-9 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Record Payment</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5 text-slate-400" />
            <span>Monthly Payroll</span>
          </p>
          <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
            {formatBDT(overview.totalBudget)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {overview.rows.length} active staff
          </p>
        </div>

        <div className="bg-white border border-emerald-200/80 rounded-xl p-4 space-y-1.5">
          <p className="text-xs font-medium text-emerald-700 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Total Paid</span>
          </p>
          <p className="text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums">
            {formatBDT(overview.totalPaid)}
          </p>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 bg-emerald-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all"
                style={{ width: `${overview.overallProgressPercent}%` }}
              />
            </div>
            <span className="text-[11px] font-semibold text-emerald-700 tabular-nums">
              {overview.overallProgressPercent}%
            </span>
          </div>
        </div>

        <div className="bg-white border border-amber-200/80 rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-amber-700 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>Remaining Due</span>
          </p>
          <p className="text-xl sm:text-2xl font-bold text-amber-700 tabular-nums">
            {formatBDT(overview.totalRemaining)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {overview.partialCount} partial · {overview.unpaidCount} unpaid
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-slate-400" />
            <span>Installments Logged</span>
          </p>
          <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
            {overview.totalInstallments}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {overview.paidCount + overview.overpaidCount} settled staff
          </p>
        </div>
      </div>

      {/* Payment Method Breakdown Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {PAYMENT_METHODS.map((pm) => {
          const total = overview.methodTotals[pm.value];
          const isActive = methodFilter === pm.value;
          return (
            <button
              key={pm.value}
              type="button"
              aria-pressed={isActive}
              onClick={() =>
                setMethodFilter((prev) => (prev === pm.value ? 'All' : pm.value))
              }
              className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer last:col-span-2 sm:last:col-span-1 ${
                isActive
                  ? `${pm.activeButtonClass} shadow-xs`
                  : 'bg-white border-slate-200/80 hover:border-slate-300 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isActive ? 'bg-white' : pm.dotClass
                    }`}
                  />
                  {pm.label}
                </span>
                <span
                  className={`text-[11px] ${
                    isActive ? 'text-white/90' : 'text-slate-400'
                  }`}
                >
                  {pm.labelBn}
                </span>
              </div>
              <p
                className={`text-sm sm:text-base font-bold tabular-nums mt-1 ${
                  isActive ? 'text-white' : 'text-slate-900'
                }`}
              >
                {formatBDT(total)}
              </p>
            </button>
          );
        })}
      </div>

      {/* Section Switcher + Filters */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          className="flex w-full sm:w-auto sm:inline-flex items-center bg-slate-100 rounded-lg p-1 self-start"
          role="tablist"
          aria-label="Salary view sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'employees'}
            onClick={() => setActiveSection('employees')}
            className={`flex-1 sm:flex-initial justify-center px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              activeSection === 'employees'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Employees</span>
            <span className="hidden sm:inline">Employee Summary</span>
            <span className="text-[11px] font-mono tabular-nums px-1.5 rounded bg-slate-100 text-slate-600">
              {overview.rows.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'history'}
            onClick={() => setActiveSection('history')}
            className={`flex-1 sm:flex-initial justify-center px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              activeSection === 'history'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">History</span>
            <span className="hidden sm:inline">Payment History</span>
            <span className="text-[11px] font-mono tabular-nums px-1.5 rounded bg-slate-100 text-slate-600">
              {filteredHistory.length}
            </span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 lg:max-w-xl justify-end">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Search salary records"
              placeholder={
                activeSection === 'employees'
                  ? 'Search employee, role...'
                  : 'Search name, TrxID, note...'
              }
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg pl-9 pr-8 text-xs sm:text-sm text-slate-900 outline-none"
            />
            {localSearch && (
              <button
                type="button"
                aria-label="Clear salary search"
                onClick={() => setLocalSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {activeSection === 'employees' && (
            <select
              aria-label="Filter by salary status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | SalaryMonthStatus)}
              className="h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 rounded-lg px-3 text-xs sm:text-sm font-medium text-slate-700 outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Partial">Partial</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Paid">Paid</option>
              <option value="Overpaid">Overpaid</option>
            </select>
          )}

          {methodFilter !== 'All' && (
            <button
              type="button"
              onClick={() => setMethodFilter('All')}
              className="h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
            >
              <span>{methodFilter}</span>
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* EMPLOYEE SUMMARY SECTION */}
      {activeSection === 'employees' && (
        <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden divide-y divide-slate-100">
          {filteredEmployeeRows.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <AlertTriangle className="w-7 h-7 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-900">
                No matching employees for {formatSalaryMonthLabel(salaryMonth)}
              </p>
              <p className="text-xs text-slate-500">
                Try clearing your search or method filter.
              </p>
            </div>
          ) : (
            filteredEmployeeRows.map((row) => (
              <div
                key={row.employee.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors"
              >
                {/* Employee Info */}
                <div className="flex items-center gap-3.5 min-w-0 lg:w-64 shrink-0">
                  <EmployeeAvatar
                    name={row.employee.name}
                    avatarUrl={row.employee.avatarUrl}
                    sizeClass="w-10 h-10"
                    textSizeClass="text-sm"
                    className="border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectEmployeeId(row.employee.id)}
                        className="text-sm font-semibold text-slate-900 hover:text-indigo-600 truncate cursor-pointer text-left"
                      >
                        {row.employee.name}
                      </button>
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      {row.employee.role} · {row.employee.department}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${statusBadgeClass(
                          row.status
                        )}`}
                      >
                        {row.status}
                      </span>
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        {row.installmentCount}{' '}
                        {row.installmentCount === 1 ? 'payout' : 'payouts'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Progress + Breakdown */}
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                    <div>
                      <span className="text-slate-400 block text-[11px]">Salary</span>
                      <span className="font-semibold text-slate-900">
                        {formatBDT(row.monthlySalary)}
                      </span>
                    </div>
                    <div>
                      <span className="text-emerald-600 block text-[11px]">Paid</span>
                      <span className="font-bold text-emerald-700">
                        {formatBDT(row.paidAmount)}
                      </span>
                    </div>
                    <div>
                      <span className="text-amber-600 block text-[11px]">
                        {row.overpaidAmount > 0 ? 'Overpaid' : 'Remaining'}
                      </span>
                      <span className="font-bold text-amber-700">
                        {formatBDT(
                          row.overpaidAmount > 0 ? row.overpaidAmount : row.remainingAmount
                        )}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${progressBarClass(
                          row.status
                        )}`}
                        style={{ width: `${row.progressPercent}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-600 tabular-nums w-9 text-right">
                      {row.progressPercent}%
                    </span>
                  </div>
                  {row.installmentCount > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {PAYMENT_METHOD_ORDER.map((m) => {
                        const amt = row.methodBreakdown[m];
                        if (amt <= 0) return null;
                        const meta = getPaymentMethodMeta(m);
                        return (
                          <span
                            key={m}
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border tabular-nums ${meta.chipClass}`}
                          >
                            {meta.label}: {formatBDT(amt)}
                          </span>
                        );
                      })}
                      {row.lastPaymentDate && (
                        <span className="text-[10px] text-slate-400 tabular-nums ml-0.5">
                          Last: {formatPaymentDateDisplay(row.lastPaymentDate)}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Row Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openNewPaymentModal(row.employee.id)}
                    aria-label={`Record payment for ${row.employee.name}`}
                    className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Pay</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectEmployeeId(row.employee.id)}
                    aria-label={`View salary history for ${row.employee.name}`}
                    className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <History className="w-3.5 h-3.5 text-slate-500" />
                    <span>History</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* PAYMENT HISTORY SECTION */}
      {activeSection === 'history' && (
        <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
          {filteredHistory.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <History className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  No salary payments recorded for {formatSalaryMonthLabel(salaryMonth)}
                </p>
                <p className="text-xs text-slate-500">
                  Every partial installment (bKash, Nagad, Rocket, Bank, Cash) will appear here with full details.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openNewPaymentModal(null)}
                className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Record First Payment</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Employee</th>
                    <th className="py-2.5 px-4">Method</th>
                    <th className="py-2.5 px-4">Account / TrxID</th>
                    <th className="py-2.5 px-4">Note</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {filteredHistory.map((p) => {
                    const meta = getPaymentMethodMeta(p.method);
                    const emp = empById.get(p.employeeId);
                    const empSummary = emp
                      ? computeEmployeeSalarySummary(emp, salaryPayments, p.salaryMonth)
                      : null;
                    const receiptUrl = empSummary
                      ? buildSalaryReceiptUrl(p, empSummary, {
                          portalOrigin,
                          companyName: companySettings.companyName,
                        })
                      : null;
                    const receiptWa =
                      emp && empSummary
                        ? buildEmployeeWhatsAppReceiptUrl(
                            emp.phone,
                            buildSalaryPaymentReceiptText(
                              p,
                              empSummary,
                              companySettings.companyName,
                              receiptUrl || undefined
                            )
                          )
                        : null;
                    const isDeleting = confirmDeleteId === p.id;
                    const linkKey = `hist-link-${p.id}`;

                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 whitespace-nowrap text-slate-700 tabular-nums">
                          {formatPaymentDateDisplay(p.paymentDate)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onSelectEmployeeId(p.employeeId)}
                            className="font-semibold text-slate-900 hover:text-indigo-600 cursor-pointer text-left"
                          >
                            {p.employeeName}
                          </button>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md border ${meta.badgeClass}`}
                          >
                            {meta.label} · {meta.labelBn}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs font-mono text-slate-600 tabular-nums">
                          <div>{p.accountNumber || '—'}</div>
                          {p.transactionId && (
                            <div className="text-[11px] text-slate-400">
                              TrxID: {p.transactionId}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 max-w-[220px] truncate">
                          {p.note || '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatBDT(p.amount)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            {empSummary && receiptUrl && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReceiptPreview({
                                      data: buildDigitalSalaryReceiptPayload(
                                        p,
                                        empSummary,
                                        companySettings.companyName
                                      ),
                                      url: receiptUrl,
                                      whatsappUrl: receiptWa,
                                    })
                                  }
                                  title="Preview digital receipt"
                                  aria-label={`Preview digital receipt for ${p.employeeName}`}
                                  className="w-7 h-7 rounded-md hover:bg-pink-50 text-slate-500 hover:text-[#E2136E] flex items-center justify-center cursor-pointer"
                                >
                                  <ReceiptText className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopy(
                                      linkKey,
                                      receiptUrl,
                                      'Digital receipt link copied!'
                                    )
                                  }
                                  title="Copy digital receipt link"
                                  aria-label={`Copy receipt link for ${p.employeeName}`}
                                  className="w-7 h-7 rounded-md hover:bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center cursor-pointer"
                                >
                                  {copiedKey === linkKey ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Link2 className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </>
                            )}
                            {receiptWa && (
                              <a
                                href={receiptWa}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Send WhatsApp receipt to ${p.employeeName}`}
                                title="Send WhatsApp receipt & link"
                                className="w-7 h-7 rounded-md hover:bg-emerald-50 text-emerald-600 flex items-center justify-center cursor-pointer"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditPaymentModal(p)}
                              aria-label={`Edit payment for ${p.employeeName}`}
                              className="w-7 h-7 rounded-md hover:bg-indigo-50 text-slate-500 hover:text-indigo-600 flex items-center justify-center cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {isDeleting ? (
                              <div className="inline-flex items-center gap-1 ml-1">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeletePayment(p.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  Yes
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1 rounded bg-slate-100 text-slate-600 text-[11px] font-medium cursor-pointer"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(p.id)}
                                aria-label={`Delete payment for ${p.employeeName}`}
                                className="w-7 h-7 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <SalaryPaymentModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setPaymentToEdit(null);
        }}
        employees={employees}
        allPayments={salaryPayments}
        defaultSalaryMonth={salaryMonth}
        defaultEmployeeId={modalEmployeeId}
        paymentToEdit={paymentToEdit}
        recordedBy={adminName}
        isSaving={isSaving}
        onSave={onSavePayment}
      />

      {receiptPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Digital salary receipt preview"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:bg-white print:p-0"
          onClick={() => setReceiptPreview(null)}
        >
          <div
            className="relative w-full max-w-[440px] my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close receipt preview"
              onClick={() => setReceiptPreview(null)}
              className="absolute -top-3 -right-2 z-20 w-8 h-8 rounded-full bg-white shadow-md border border-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center cursor-pointer print:hidden"
            >
              <X className="w-4 h-4" />
            </button>
            <SalaryReceiptPage
              data={receiptPreview.data}
              receiptUrl={receiptPreview.url}
              whatsappUrl={receiptPreview.whatsappUrl}
              embedded
              onNotify={showToast}
            />
          </div>
        </div>
      )}
    </div>
  );
};
