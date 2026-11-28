import React from 'react';
import { AttendanceStatus } from '../types';
import { PrintableAttendanceSummary, formatTime12Hour } from '../utils/attendanceUtils';
import { EmployeeAvatar } from './EmployeeAvatar';

interface DailyAttendancePrintReportProps {
  companyName: string;
  selectedDate: string;
  workStartTime: string;
  workEndTime: string;
  summary: PrintableAttendanceSummary;
  adminName?: string;
  printedAt: string;
}

function formatReadableDate(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getStatusBadgeStyles(status: AttendanceStatus): {
  rowClass: string;
  badgeClass: string;
  label: string;
} {
  switch (status) {
    case 'Present':
      return {
        rowClass: 'bg-white',
        badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300',
        label: 'Present',
      };
    case 'Late':
      return {
        rowClass: 'bg-amber-50/60',
        badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
        label: 'Late',
      };
    case 'Absent':
      return {
        rowClass: 'bg-rose-50/60',
        badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
        label: 'Absent',
      };
    case 'Leave':
      return {
        rowClass: 'bg-indigo-50/60',
        badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-300',
        label: 'Leave',
      };
  }
}

export const DailyAttendancePrintReport: React.FC<DailyAttendancePrintReportProps> = ({
  companyName,
  selectedDate,
  workStartTime,
  workEndTime,
  summary,
  adminName = 'Administrator',
  printedAt,
}) => {
  const safeCompany = companyName.trim() || 'RunBD';

  return (
    <section
      aria-label="Daily Office Attendance Report Print Layout"
      className="hidden print:block print-report-sheet bg-white text-slate-900 p-1"
    >
      {/* Report Header */}
      <div className="flex items-start justify-between border-b-2 border-slate-800 pb-3 mb-3">
        <div className="flex items-center space-x-3">
          <div className="h-11 px-2 rounded-lg border border-slate-200 bg-white flex items-center justify-center">
            <img
              src="/assets/aistudio/logo_24b51984.png"
              alt={`${safeCompany} logo`}
              className="h-7 w-auto object-contain"
            />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">
              {safeCompany}
            </h1>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Official Attendance Register
            </p>
          </div>
        </div>

        <div className="text-right">
          <h2 className="text-base font-extrabold text-slate-900 uppercase tracking-tight">
            Daily Office Attendance Report
          </h2>
          <p className="text-[11px] font-semibold text-slate-700 mt-0.5">
            Date: <span className="font-bold text-slate-900">{selectedDate}</span> ({formatReadableDate(selectedDate)})
          </p>
          <p className="text-[11px] font-medium text-slate-600">
            Official Shift: <span className="font-bold text-slate-900">{formatTime12Hour(workStartTime)} – {formatTime12Hour(workEndTime)}</span>
          </p>
        </div>
      </div>

      {/* Quick Summary Bar */}
      <div className="grid grid-cols-5 gap-2 mb-3">
        <div className="border border-slate-300 rounded-md px-2.5 py-1.5 text-center bg-slate-50">
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Total Staff</p>
          <p className="text-sm font-extrabold text-slate-900">{summary.totalStaff}</p>
        </div>
        <div className="border border-emerald-300 rounded-md px-2.5 py-1.5 text-center bg-emerald-50">
          <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-700">Present</p>
          <p className="text-sm font-extrabold text-emerald-800">{summary.presentCount}</p>
        </div>
        <div className="border border-amber-300 rounded-md px-2.5 py-1.5 text-center bg-amber-50">
          <p className="text-[9px] font-bold uppercase tracking-wider text-amber-700">Late</p>
          <p className="text-sm font-extrabold text-amber-800">{summary.lateCount}</p>
        </div>
        <div className="border border-rose-300 rounded-md px-2.5 py-1.5 text-center bg-rose-50">
          <p className="text-[9px] font-bold uppercase tracking-wider text-rose-700">Absent</p>
          <p className="text-sm font-extrabold text-rose-800">{summary.absentCount}</p>
        </div>
        <div className="border border-indigo-300 rounded-md px-2.5 py-1.5 text-center bg-indigo-50">
          <p className="text-[9px] font-bold uppercase tracking-wider text-indigo-700">On Leave</p>
          <p className="text-sm font-extrabold text-indigo-800">{summary.leaveCount}</p>
        </div>
      </div>

      {/* Compact Single-Page Table */}
      <table className="w-full border-collapse border border-slate-300 text-[11px]">
        <thead>
          <tr className="bg-slate-100 text-slate-800 text-[10px] font-bold uppercase tracking-wider">
            <th className="border border-slate-300 py-1.5 px-2 text-center w-9">SL</th>
            <th className="border border-slate-300 py-1.5 px-2 text-left">Employee Name</th>
            <th className="border border-slate-300 py-1.5 px-2 text-left">Role / Department</th>
            <th className="border border-slate-300 py-1.5 px-2 text-center w-20">Status</th>
            <th className="border border-slate-300 py-1.5 px-2 text-center w-24">Check-In Time</th>
            <th className="border border-slate-300 py-1.5 px-2 text-center w-24">Check-Out Time</th>
            <th className="border border-slate-300 py-1.5 px-2 text-left">Remarks / Note</th>
          </tr>
        </thead>
        <tbody>
          {summary.rows.length === 0 ? (
            <tr>
              <td colSpan={7} className="border border-slate-300 py-6 px-3 text-center text-slate-500">
                No employee attendance records found for {selectedDate}.
              </td>
            </tr>
          ) : (
            summary.rows.map((row) => {
              const style = getStatusBadgeStyles(row.status);
              return (
                <tr key={row.employeeId} className={style.rowClass}>
                  <td className="border border-slate-300 py-1 px-2 text-center font-semibold text-slate-700">
                    {row.sl}
                  </td>
                  <td className="border border-slate-300 py-1 px-2 font-bold text-slate-900">
                    <div className="flex items-center space-x-2">
                      <EmployeeAvatar
                        name={row.employeeName}
                        avatarUrl={row.avatarUrl}
                        sizeClass="w-5 h-5"
                        textSizeClass="text-[8px]"
                      />
                      <span>{row.employeeName}</span>
                    </div>
                  </td>
                  <td className="border border-slate-300 py-1 px-2 text-slate-700">
                    <span className="font-semibold text-slate-800">{row.role}</span>
                    <span className="text-slate-400"> • </span>
                    <span>{row.department}</span>
                  </td>
                  <td className="border border-slate-300 py-1 px-2 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold ${style.badgeClass}`}
                    >
                      {style.label}
                    </span>
                  </td>
                  <td className="border border-slate-300 py-1 px-2 text-center font-mono font-semibold text-slate-900">
                    {row.checkInDisplay}
                  </td>
                  <td className="border border-slate-300 py-1 px-2 text-center font-mono text-slate-700">
                    {row.checkOutDisplay}
                  </td>
                  <td className="border border-slate-300 py-1 px-2 text-slate-700">
                    {row.remarks}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>

      {/* Report Footer */}
      <div className="mt-6 pt-4 border-t border-slate-300 grid grid-cols-3 gap-4 items-end text-[10px] text-slate-700">
        <div>
          <div className="border-b border-slate-400 w-44 h-6 mb-1" />
          <p className="font-bold text-slate-900">Prepared By</p>
          <p className="text-slate-500">{adminName}</p>
        </div>

        <div className="text-center pb-0.5">
          <p className="font-semibold text-slate-500">Printed on</p>
          <p className="font-mono font-semibold text-slate-800">{printedAt}</p>
        </div>

        <div className="flex flex-col items-end">
          <div className="border-b border-slate-400 w-52 h-6 mb-1" />
          <p className="font-bold text-slate-900">Authorized Signature ({safeCompany} Admin)</p>
          <p className="text-slate-500">Approved &amp; Verified</p>
        </div>
      </div>
    </section>
  );
};
