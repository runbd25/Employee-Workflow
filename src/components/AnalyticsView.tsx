import React from 'react';
import { Employee, AttendanceRecord, Department } from '../types';
import { TrendingUp, Award, Download, Wallet } from 'lucide-react';
import { formatBDT } from '../utils/attendanceUtils';

interface AnalyticsViewProps {
  employees: Employee[];
  departments: Department[];
  attendanceRecords: AttendanceRecord[];
  onExportCsv: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  employees,
  departments,
  attendanceRecords,
  onExportCsv,
}) => {
  const activeEmployees = employees.filter((e) => e.status === 'Active');
  const totalMonthlyPayroll = activeEmployees.reduce((acc, e) => acc + e.salary, 0);
  const avgMonthlySalary =
    employees.length > 0
      ? Math.round(employees.reduce((acc, e) => acc + e.salary, 0) / employees.length)
      : 0;

  const totalPresentOrLate = attendanceRecords.filter(
    (r) => r.status === 'Present' || r.status === 'Late'
  ).length;
  const overallAttendanceRate =
    attendanceRecords.length > 0
      ? Math.round((totalPresentOrLate / attendanceRecords.length) * 100)
      : 0;

  const configuredNames = new Set(
    departments.map((d) => d.name.trim().toLowerCase()).filter(Boolean)
  );
  const autoDepartments: Array<Department & { isFromEmployees?: boolean }> = [];
  const seenAuto = new Set<string>();
  employees.forEach((emp) => {
    const rawName = (emp.department || '').trim();
    if (!rawName) return;
    const key = rawName.toLowerCase();
    if (!configuredNames.has(key) && !seenAuto.has(key)) {
      seenAuto.add(key);
      autoDepartments.push({
        id: `auto-${key.replace(/[^a-z0-9]+/g, '-')}`,
        name: rawName,
        description: 'Auto-listed from staff directory',
        head: 'Unassigned',
        isFromEmployees: true,
      });
    }
  });

  const effectiveDepartments: Array<Department & { isFromEmployees?: boolean }> = [
    ...departments,
    ...autoDepartments,
  ];

  const deptStats = effectiveDepartments.map((dept) => {
    const deptKey = dept.name.trim().toLowerCase();
    const deptEmployees = employees.filter(
      (e) => (e.department || '').trim().toLowerCase() === deptKey
    );
    const activeCount = deptEmployees.filter((e) => e.status === 'Active').length;
    const payroll = deptEmployees.reduce((acc, e) => acc + e.salary, 0);

    const deptEmpIds = new Set(deptEmployees.map((e) => e.id));
    const deptRecs = attendanceRecords.filter((r) => deptEmpIds.has(r.employeeId));
    const presentRecs = deptRecs.filter(
      (r) => r.status === 'Present' || r.status === 'Late'
    ).length;
    const hasRecords = deptRecs.length > 0;
    const rate = hasRecords ? Math.round((presentRecs / deptRecs.length) * 100) : 0;

    return {
      ...dept,
      totalCount: deptEmployees.length,
      activeCount,
      payroll,
      hasRecords,
      attendanceRate: rate,
    };
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div className="space-y-1 min-w-0">
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">
            Analytics &amp; Workforce Reports
          </h2>
          <p className="text-xs text-slate-500">
            Department headcount, attendance rates, and monthly BDT payroll breakdown
          </p>
        </div>

        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Export Full Report CSV</span>
        </button>
      </div>

      {/* Summary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white rounded-xl border border-slate-200/80 p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Total Monthly Payroll</span>
            <Wallet className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight tabular-nums font-mono">
            {formatBDT(totalMonthlyPayroll)}
          </div>
          <p className="text-xs font-medium text-emerald-600 tabular-nums">
            {activeEmployees.length > 0
              ? `${activeEmployees.length} active staff allocation`
              : 'No active employees yet'}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Average Monthly Salary</span>
            <Award className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight tabular-nums font-mono">
            {formatBDT(avgMonthlySalary)}
          </div>
          <p className="text-xs font-medium text-indigo-600">
            {employees.length > 0 ? 'Across all personnel (BDT)' : 'Add employees to compute'}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Overall Attendance Rate</span>
            <TrendingUp className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight tabular-nums">
            {overallAttendanceRate}%
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            {attendanceRecords.length > 0
              ? `Based on ${attendanceRecords.length} logged record(s)`
              : 'No attendance records logged yet'}
          </p>
        </div>
      </div>

      {/* Department Breakdown Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80">
          <h3 className="text-sm sm:text-base font-semibold text-slate-900">
            Department Headcount &amp; Performance
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Employees, attendance rates, and monthly BDT payroll by department
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-5">Department</th>
                <th className="py-3 px-5">Head</th>
                <th className="py-3 px-5">Staff Count</th>
                <th className="py-3 px-5">Attendance Rate</th>
                <th className="py-3 px-5 text-right">Monthly Payroll</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {deptStats.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400 font-medium">
                    No departments configured yet.
                  </td>
                </tr>
              ) : (
                deptStats.map((dept) => (
                  <tr key={dept.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5">
                      <p className="font-semibold text-slate-900">{dept.name}</p>
                      <p className="text-xs text-slate-500">{dept.description}</p>
                    </td>
                    <td className="py-3.5 px-5 text-slate-700 font-medium">{dept.head}</td>
                    <td className="py-3.5 px-5 tabular-nums">
                      <span className="text-xs font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                        {dept.activeCount} active / {dept.totalCount} total
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      {dept.hasRecords ? (
                        <div className="flex items-center gap-2.5">
                          <div className="w-24 bg-slate-100 h-1.5 rounded-full overflow-hidden">
                            <div
                              className="bg-emerald-500 h-full rounded-full"
                              style={{ width: `${dept.attendanceRate}%` }}
                            />
                          </div>
                          <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums">
                            {dept.attendanceRate}%
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 tabular-nums">No data (0%)</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-semibold text-slate-800 tabular-nums">
                      {formatBDT(dept.payroll)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
