import React, { useState } from 'react';
import { CompanySettings, Employee, SalaryPayment } from '../types';
import { SalaryView } from './SalaryView';
import { getInitials } from '../services/auth';
import { Loader2, LogOut, ShieldCheck, Wallet } from 'lucide-react';

interface SalaryManagerPortalProps {
  employees: Employee[];
  salaryPayments: SalaryPayment[];
  companySettings: CompanySettings;
  managerName: string;
  managerEmail: string;
  isLoadingData?: boolean;
  isSavingSalary?: boolean;
  googleSheetsConfigured?: boolean;
  isSyncingSalaryTabs?: boolean;
  onSyncAllSalaryTabs?: () => Promise<void> | void;
  onSyncEmployeeSalaryTab?: (employee: Employee) => Promise<void> | void;
  onSaveSalaryPayment: (payment: SalaryPayment, isEdit: boolean) => Promise<void> | void;
  onDeleteSalaryPayment: (paymentId: string) => Promise<void> | void;
  onLogout: () => void;
  showToast: (message: string, type?: 'success' | 'error') => void;
}

export const SalaryManagerPortal: React.FC<SalaryManagerPortalProps> = ({
  employees,
  salaryPayments,
  companySettings,
  managerName,
  managerEmail,
  isLoadingData = false,
  isSavingSalary = false,
  googleSheetsConfigured = false,
  isSyncingSalaryTabs = false,
  onSyncAllSalaryTabs,
  onSyncEmployeeSalaryTab,
  onSaveSalaryPayment,
  onDeleteSalaryPayment,
  onLogout,
  showToast,
}) => {
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
  const brandName = companySettings.companyName?.trim() || 'RunBD';

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans text-slate-900 antialiased">
      {/* Restricted Portal Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200/80 print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/aistudio/logo_24b51984.png"
              alt={`${brandName} logo`}
              className="h-9 w-auto rounded-lg border border-slate-200/80 bg-white p-0.5 object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight truncate">
                  {brandName} Payroll Portal
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  <Wallet className="w-3 h-3" />
                  <span>Salary &amp; Payouts Only</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600 shrink-0" />
                <span>Restricted access · Salary records, receipts &amp; disbursements</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:flex items-center gap-2.5 pr-2.5 border-r border-slate-200">
              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                {getInitials(managerName)}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-semibold text-slate-900">{managerName}</p>
                <p className="text-[11px] text-slate-500 font-mono">{managerEmail}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content — Salary & Payouts Module Only */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 print:p-0 print:max-w-none">
        {isLoadingData ? (
          <div className="bg-white border border-slate-200/80 rounded-xl p-10 flex flex-col items-center justify-center gap-2.5 text-center">
            <Loader2 className="w-5 h-5 text-emerald-600 animate-spin" />
            <p className="text-xs font-medium text-slate-600">Loading payroll workspace...</p>
          </div>
        ) : (
          <SalaryView
            employees={employees}
            salaryPayments={salaryPayments}
            companySettings={companySettings}
            selectedEmployeeId={selectedEmployeeId}
            onSelectEmployeeId={setSelectedEmployeeId}
            adminName={managerName}
            isSaving={isSavingSalary}
            googleSheetsConfigured={googleSheetsConfigured}
            isSyncingTabs={isSyncingSalaryTabs}
            onSyncAllSalaryTabs={onSyncAllSalaryTabs}
            onSyncEmployeeSalaryTab={onSyncEmployeeSalaryTab}
            onSavePayment={onSaveSalaryPayment}
            onDeletePayment={onDeleteSalaryPayment}
            showToast={showToast}
            embedded={true}
          />
        )}
      </main>
    </div>
  );
};
