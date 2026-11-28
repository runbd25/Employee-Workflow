import React from 'react';
import { Employee, AttendanceRecord, Department } from '../types';
import { BarChart3, TrendingUp, Award, Download } from 'lucide-react';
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
  const avgMonthlySalary = employees.length > 0
    ? Math.round(employees.reduce((acc, e) => acc + e.salary, 0) / employees.length)
    : 0;

  const totalPresentOrLate = attendanceRecords.filter(
    (r) => r.status === 'Present' || r.status === 'Late'
  ).length;
  const overallAttendanceRate = attendanceRecords.length > 0
    ? Math.round((totalPresentOrLate / attendanceRecords.length) * 100)
    : 0;

  // Calculate department stats from real data
  const deptStats = departments.map((dept) => {
    const deptEmployees = employees.filter((e) => e.department === dept.name);
    const activeCount = deptEmployees.filter((e) => e.status === 'Active').length;
    const payroll = deptEmployees.reduce((acc, e) => acc + e.salary, 0);

    const deptEmpIds = new Set(deptEmployees.map((e) => e.id));
    const deptRecs = attendanceRecords.filter((r) => deptEmpIds.has(r.employeeId));
    const presentRecs = deptRecs.filter((r) => r.status === 'Present' || r.status === 'Late').length;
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
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-[#5B32E5] flex items-center justify-center shrink-0">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">Analytics & Workforce Reports</h3>
            <p className="text-xs text-slate-500 font-medium">Department performance, real attendance metrics, and monthly BDT payroll</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onExportCsv}
          className="bg-[#5B32E5] hover:bg-[#4C24C9] text-white px-5 py-3 rounded-xl font-bold text-sm shadow-md transition-all flex items-center space-x-2 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Export Full Report CSV</span>
        </button>
      </div>

      {/* Summary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Monthly Payroll</p>
            <h3 className="text-3xl font-extrabold text-slate-900 mt-1">{formatBDT(totalMonthlyPayroll)}</h3>
            <p className="text-xs text-emerald-600 font-semibold mt-1">
              {activeEmployees.length > 0 ? `${activeEmployees.length} active staff allocation` : 'No active employees yet'}
            </p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-extrabold text-2xl">
            ৳
          </div>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Average Monthly Salary</p>
            <h3 className="text-3xl font-extrabold text-slate-900 mt-1">{formatBDT(avgMonthlySalary)}</h3>
            <p className="text-xs text-indigo-600 font-semibold mt-1">
              {employees.length > 0 ? 'Across all personnel (BDT)' : 'Add employees to compute'}
            </p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-[#5B32E5] flex items-center justify-center">
            <Award className="w-7 h-7" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Overall Attendance Rate</p>
            <h3 className="text-3xl font-extrabold text-slate-900 mt-1">{overallAttendanceRate}%</h3>
            <p className="text-xs text-slate-500 font-semibold mt-1">
              {attendanceRecords.length > 0
                ? `Based on ${attendanceRecords.length} logged record(s)`
                : 'No attendance records logged yet'}
            </p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-purple-50 text-[#5B32E5] flex items-center justify-center">
            <TrendingUp className="w-7 h-7" />
          </div>
        </div>
      </div>

      {/* Department Breakdown Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h4 className="text-lg font-bold text-slate-900">Department Headcount & Performance</h4>
            <p className="text-xs text-slate-500 font-medium">Breakdown of employees, attendance rates, and monthly BDT payroll by department</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                <th className="py-4 px-6">Department</th>
                <th className="py-4 px-6">Head</th>
                <th className="py-4 px-6">Staff Count</th>
                <th className="py-4 px-6">Attendance Rate</th>
                <th className="py-4 px-6">Monthly Payroll</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {deptStats.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400 font-medium">
                    No departments configured yet.
                  </td>
                </tr>
              ) : (
                deptStats.map((dept) => (
                  <tr key={dept.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-6 font-bold text-slate-900">
                      <div>
                        <span>{dept.name}</span>
                        <p className="text-xs font-normal text-slate-400">{dept.description}</p>
                      </div>
                    </td>
                    <td className="py-4 px-6 font-medium text-slate-700">{dept.head}</td>
                    <td className="py-4 px-6">
                      <span className="text-xs font-bold bg-purple-50 text-[#5B32E5] px-3 py-1 rounded-full">
                        {dept.activeCount} Active ({dept.totalCount} total)
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      {dept.hasRecords ? (
                        <div className="flex items-center space-x-3">
                          <div className="w-24 bg-slate-100 h-2 rounded-full overflow-hidden">
                            <div
                              className="bg-emerald-500 h-full rounded-full"
                              style={{ width: `${dept.attendanceRate}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold text-slate-700">{dept.attendanceRate}%</span>
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-slate-400">No data (0%)</span>
                      )}
                    </td>
                    <td className="py-4 px-6 font-mono font-bold text-slate-800">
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
