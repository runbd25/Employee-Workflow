import React, { useState } from 'react';
import { Employee, AttendanceRecord } from '../types';
import { X, Mail, Phone, Calendar, Briefcase, MapPin, User, IdCard, FileSpreadsheet, KeyRound, Copy, Check, Wallet, ScrollText } from 'lucide-react';
import { formatBDT } from '../utils/attendanceUtils';
import { getEmployeePreferredMethod, getPaymentMethodMeta } from '../utils/salaryUtils';
import { computeEmployeeAccessCode, buildEmployeeCheckInUrl } from '../services/auth';
import { EmployeeAvatar } from './EmployeeAvatar';

interface EmployeeDetailModalProps {
  employee: Employee | null;
  isOpen: boolean;
  onClose: () => void;
  attendanceRecords: AttendanceRecord[];
  publicPortalUrl?: string;
  onOpenEmployeeSheet?: (emp: Employee) => void;
  onOpenSalaryLedger?: (emp: Employee) => void;
  onOpenOfferLetter?: (emp: Employee) => void;
  showToast?: (message: string, type?: 'success' | 'error') => void;
}

export const EmployeeDetailModal: React.FC<EmployeeDetailModalProps> = ({
  employee,
  isOpen,
  onClose,
  attendanceRecords,
  publicPortalUrl,
  onOpenEmployeeSheet,
  onOpenSalaryLedger,
  onOpenOfferLetter,
  showToast,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  if (!isOpen || !employee) return null;

  const personalPin = computeEmployeeAccessCode(employee.id);
  const personalCheckInUrl = buildEmployeeCheckInUrl(employee.id, publicPortalUrl, employee.name);

  // Get recent attendance for this employee
  const empAttendance = attendanceRecords
    .filter((r) => r.employeeId === employee.id)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5);

  let badgeColor = 'bg-emerald-50 text-emerald-600 border-emerald-200';
  if (employee.status === 'Inactive') badgeColor = 'bg-slate-100 text-slate-500 border-slate-200';
  if (employee.status === 'On Leave') badgeColor = 'bg-amber-50 text-amber-600 border-amber-200';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${employee.name} profile`}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div className="bg-white rounded-xl shadow-xl border border-slate-200/80 max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-scale-up">
        {/* Clean Header */}
        <div className="px-5 sm:px-6 py-4 bg-slate-50/70 border-b border-slate-200/80 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center space-x-3.5 min-w-0">
            <EmployeeAvatar
              name={employee.name}
              avatarUrl={employee.avatarUrl}
              sizeClass="w-12 h-12"
              textSizeClass="text-base"
              className="ring-2 ring-white shadow-xs shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-semibold text-slate-900 truncate">{employee.name}</h3>
                <span className={`text-[11px] px-2 py-0.5 rounded-md font-medium border ${badgeColor} shrink-0`}>
                  {employee.status}
                </span>
              </div>
              <p className="text-xs font-medium text-indigo-600 truncate">{employee.role}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="w-8 h-8 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Profile Card Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {/* Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 bg-slate-50/80 rounded-lg border border-slate-200/80 flex items-center space-x-3">
              <Briefcase className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 font-medium">Department</p>
                <p className="text-xs font-semibold text-slate-900 truncate">{employee.department}</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50/80 rounded-lg border border-slate-200/80 flex items-center space-x-3">
              <span className="w-4 text-center text-sm font-semibold text-slate-400 shrink-0">৳</span>
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 font-medium">Monthly Salary (BDT)</p>
                <p className="text-xs font-semibold text-slate-900 tabular-nums">{formatBDT(employee.salary)}</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50/80 rounded-lg border border-slate-200/80 flex items-center space-x-3">
              <Mail className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 font-medium">Email Address</p>
                <p className="text-xs font-semibold text-slate-900 truncate">{employee.email}</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50/80 rounded-lg border border-slate-200/80 flex items-center space-x-3">
              <Phone className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 font-medium">Phone Number</p>
                <p className="text-xs font-semibold text-slate-900 tabular-nums">{employee.phone}</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50/80 rounded-lg border border-slate-200/80 flex items-center space-x-3">
              <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 font-medium">Hired Date</p>
                <p className="text-xs font-semibold text-slate-900 tabular-nums">{employee.hiredDate}</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50/80 rounded-lg border border-slate-200/80 flex items-center space-x-3">
              <User className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 font-medium">Father&apos;s Name</p>
                <p className="text-xs font-semibold text-slate-900 truncate">{employee.fatherName || '—'}</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50/80 rounded-lg border border-slate-200/80 flex items-center space-x-3">
              <User className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 font-medium">Mother&apos;s Name</p>
                <p className="text-xs font-semibold text-slate-900 truncate">{employee.motherName || '—'}</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50/80 rounded-lg border border-slate-200/80 flex items-center space-x-3">
              <IdCard className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 font-medium">NID Number</p>
                <p className="text-xs font-semibold text-slate-900 font-mono tabular-nums truncate">
                  {employee.nid || '—'}
                </p>
              </div>
            </div>

            {(() => {
              const prefMethod = getEmployeePreferredMethod(employee);
              const prefMeta = getPaymentMethodMeta(prefMethod);
              const items = [
                { label: 'bKash', value: employee.bkashNumber, cls: 'text-pink-700' },
                { label: 'Nagad', value: employee.nagadNumber, cls: 'text-orange-700' },
                { label: 'Rocket', value: employee.rocketNumber, cls: 'text-purple-700' },
                { label: 'Bank', value: employee.bankAccount, cls: 'text-sky-700' },
              ].filter((i) => Boolean((i.value || '').trim()));
              if (!employee.preferredPaymentMethod && items.length === 0) return null;
              return (
                <div className="p-3.5 bg-slate-50/80 rounded-lg border border-slate-200/80 flex items-start space-x-3 sm:col-span-2">
                  <Wallet className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[11px] text-slate-500 font-medium">Payout Method &amp; Numbers</p>
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded border ${prefMeta.chipClass}`}>
                        Preferred: {prefMeta.label} ({prefMeta.labelBn})
                      </span>
                    </div>
                    {items.length > 0 ? (
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono tabular-nums">
                        {items.map((item) => (
                          <span key={item.label} className="text-slate-700">
                            <span className={`font-sans font-semibold ${item.cls}`}>{item.label}:</span>{' '}
                            {item.value}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">Uses employee phone number for MFS.</p>
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="p-3.5 bg-slate-50/80 rounded-lg border border-slate-200/80 flex items-start space-x-3 sm:col-span-2">
              <KeyRound className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-[11px] text-slate-500 font-medium">Personal Check-In PIN &amp; Link</p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold text-indigo-700 bg-white px-2.5 py-0.5 rounded border border-indigo-200 select-all tabular-nums">
                    PIN: {personalPin}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(personalCheckInUrl);
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 2500);
                        showToast?.(`Check-in link for ${employee.name} copied!`, 'success');
                      } catch {
                        showToast?.('Failed to copy link.', 'error');
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border transition-colors cursor-pointer ${
                      copiedLink
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-white text-indigo-600 hover:bg-indigo-50 border-indigo-200'
                    }`}
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Link Copied!' : 'Copy Check-In Link'}</span>
                  </button>
                </div>
                <p className="text-[11px] font-mono text-slate-600 truncate select-all" title={personalCheckInUrl}>
                  {personalCheckInUrl}
                </p>
              </div>
            </div>
          </div>

          {/* Recent Attendance History */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Recent Attendance Records</h4>
            <div className="bg-white rounded-lg border border-slate-200/80 overflow-hidden divide-y divide-slate-100">
              {empAttendance.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">No recent attendance recorded.</div>
              ) : (
                empAttendance.map((rec) => (
                  <div key={rec.id} className="px-3.5 py-2.5 flex items-center justify-between text-xs gap-2">
                    <span className="font-medium text-slate-800 tabular-nums">{rec.date}</span>
                    <span className={`px-2 py-0.5 rounded-md font-medium ${
                      rec.status === 'Present' ? 'bg-emerald-50 text-emerald-700' :
                      rec.status === 'Late' ? 'bg-amber-50 text-amber-700' :
                      rec.status === 'Absent' ? 'bg-rose-50 text-rose-700' : 'bg-indigo-50 text-indigo-700'
                    }`}>
                      {rec.status}
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">{rec.checkInTime || '--'} ~ {rec.checkOutTime || '--'}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
            {onOpenOfferLetter && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenOfferLetter(employee);
                }}
                className="bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200 px-4 py-2 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ScrollText className="w-3.5 h-3.5" />
                <span>Joining Letter</span>
              </button>
            )}
            {onOpenSalaryLedger && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSalaryLedger(employee);
                }}
                className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 px-4 py-2 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Salary Ledger</span>
              </button>
            )}
            {onOpenEmployeeSheet && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEmployeeSheet(employee);
                }}
                className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-4 py-2 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Open Attendance Sheet</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer"
            >
              Close Profile
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
