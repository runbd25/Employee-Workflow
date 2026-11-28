import React from 'react';
import { Employee, AttendanceRecord, CompanySettings } from '../types';
import { Users, UserCheck, Clock, UserX, TrendingUp, ArrowRight, Award } from 'lucide-react';
import { getDateString } from '../data/initialData';
import { formatTime12Hour } from '../utils/attendanceUtils';

interface DashboardProps {
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  companySettings: CompanySettings;
  setActiveTab: (tab: string) => void;
  onOpenAddEmployee: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  employees,
  attendanceRecords,
  companySettings,
  setActiveTab,
  onOpenAddEmployee,
}) => {
  const today = getDateString(0);
  const activeEmployees = employees.filter((e) => e.status === 'Active');
  const todayRecords = attendanceRecords.filter((r) => r.date === today);

  const presentCount = todayRecords.filter((r) => r.status === 'Present').length;
  const lateCount = todayRecords.filter((r) => r.status === 'Late').length;
  const absentCount = todayRecords.filter((r) => r.status === 'Absent').length;
  const leaveCount = todayRecords.filter((r) => r.status === 'Leave').length;

  const totalActive = activeEmployees.length;
  const attendanceRate = totalActive > 0 ? Math.round(((presentCount + lateCount) / totalActive) * 100) : 0;

  // Calculate past 7 days attendance trend
  const past7Days = Array.from({ length: 7 }, (_, i) => {
    const d = getDateString(6 - i);
    const dayName = new Date(d).toLocaleDateString('en-US', { weekday: 'short' });
    const dayRecs = attendanceRecords.filter((r) => r.date === d);
    const present = dayRecs.filter((r) => r.status === 'Present' || r.status === 'Late').length;
    return { date: d, day: dayName, present };
  });

  const maxPresent = Math.max(...past7Days.map((d) => d.present), totalActive || 1);
  const shiftStartFormatted = formatTime12Hour(companySettings.workStartTime);

  return (
    <div className="p-8 pb-8 space-y-8 max-w-7xl mx-auto">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-[#5B32E5] to-[#7C53F5] rounded-3xl p-8 text-white shadow-xl shadow-indigo-500/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="space-y-2 relative z-10">
          <div className="inline-flex items-center space-x-2 bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-xs font-semibold">
            <Award className="w-3.5 h-3.5 text-yellow-300" />
            <span>{companySettings.companyName} • Shift {formatTime12Hour(companySettings.workStartTime)} – {formatTime12Hour(companySettings.workEndTime)}</span>
          </div>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Welcome back, Administrator</h2>
          <p className="text-purple-100 text-sm max-w-xl">
            {employees.length === 0
              ? 'Your workspace is ready. Add your first real employee to start tracking daily attendance and payroll.'
              : 'Here is your daily overview of employee attendance, department metrics, and workforce activity for today.'}
          </p>
        </div>
        <div className="flex items-center space-x-3 relative z-10 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('attendance')}
            className="bg-white text-[#5B32E5] hover:bg-purple-50 px-5 py-3 rounded-xl font-bold text-sm shadow-md transition-all cursor-pointer whitespace-nowrap"
          >
            Manage Attendance
          </button>
          <button
            type="button"
            onClick={onOpenAddEmployee}
            className="bg-purple-700/60 hover:bg-purple-700 text-white border border-white/20 px-5 py-3 rounded-xl font-bold text-sm backdrop-blur-md transition-all cursor-pointer whitespace-nowrap"
          >
            + Add Employee
          </button>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Card 1 */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Employees</p>
            <h3 className="text-3xl font-extrabold text-slate-900">{employees.length}</h3>
            <p className="text-xs text-emerald-600 font-semibold flex items-center">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block mr-1.5" />
              {activeEmployees.length} Active Staff
            </p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-[#5B32E5] flex items-center justify-center">
            <Users className="w-7 h-7" />
          </div>
        </div>

        {/* Card 2 */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Today's Attendance</p>
            <h3 className="text-3xl font-extrabold text-slate-900">{attendanceRate}%</h3>
            <p className="text-xs text-indigo-600 font-semibold flex items-center">
              <TrendingUp className="w-3.5 h-3.5 mr-1" />
              {presentCount + lateCount} of {totalActive} present
            </p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <UserCheck className="w-7 h-7" />
          </div>
        </div>

        {/* Card 3 */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Late Arrivals</p>
            <h3 className="text-3xl font-extrabold text-slate-900">{lateCount}</h3>
            <p className="text-xs text-amber-600 font-semibold">
              {lateCount === 0 ? 'No late check-ins' : 'Requires note check'}
            </p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Clock className="w-7 h-7" />
          </div>
        </div>

        {/* Card 4 */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Absent / Leave</p>
            <h3 className="text-3xl font-extrabold text-slate-900">{absentCount + leaveCount}</h3>
            <p className="text-xs text-rose-500 font-semibold">{absentCount} absent, {leaveCount} on leave</p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center">
            <UserX className="w-7 h-7" />
          </div>
        </div>
      </div>

      {/* Charts & Quick Activity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
        {/* Attendance Trend Bar Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col justify-between space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h3 className="text-lg font-bold text-slate-900">7-Day Attendance Trend</h3>
              <p className="text-xs text-slate-500 font-medium">Daily present employee count over the past week</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              className="text-xs font-bold text-[#5B32E5] hover:underline flex items-center space-x-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Detailed Analytics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {employees.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 rounded-2xl p-6 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-purple-50 text-[#5B32E5] flex items-center justify-center">
                <Users className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-800">No attendance data yet</p>
              <p className="text-xs text-slate-400 max-w-xs">
                No employees added yet. Click '+ Add Employee' to start building your team and logging attendance.
              </p>
              <button
                onClick={onOpenAddEmployee}
                className="bg-[#5B32E5] hover:bg-[#4C24C9] text-white px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                + Add Employee
              </button>
            </div>
          ) : (
            <div className="h-64 flex items-end justify-between gap-4 pt-8 pb-4 px-2 border-b border-slate-100">
              {past7Days.map((item, idx) => {
                const heightPercent = item.present > 0 ? Math.round((item.present / maxPresent) * 100) : 0;
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end group relative">
                    {/* Tooltip */}
                    <div className="absolute -top-10 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-white text-[11px] font-semibold py-1 px-2.5 rounded-lg whitespace-nowrap shadow-md pointer-events-none z-10">
                      {item.present} staff present
                    </div>
                    <div
                      style={{ height: `${Math.max(heightPercent, item.present > 0 ? 12 : 4)}%` }}
                      className={`w-full max-w-[48px] rounded-2xl transition-all duration-300 ${
                        item.present === 0
                          ? 'bg-slate-100'
                          : idx === past7Days.length - 1
                            ? 'bg-[#5B32E5] shadow-lg shadow-indigo-500/30'
                            : 'bg-indigo-100 group-hover:bg-[#5B32E5]/70'
                      }`}
                    />
                    <span className="text-xs font-semibold text-slate-500 mt-3">{item.day}</span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-slate-500 font-medium pt-2">
            <span className="flex items-center space-x-2">
              <span className="w-3 h-3 rounded-lg bg-[#5B32E5] inline-block" />
              <span>Today's Live Data</span>
            </span>
            <span>Total Workforce Pool: {totalActive} Active</span>
          </div>
        </div>

        {/* Quick Today's Status breakdown */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col justify-between space-y-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-bold text-slate-900 whitespace-nowrap">Today's Breakdown</h3>
            <span className="text-xs font-semibold bg-purple-50 text-[#5B32E5] px-3 py-1 rounded-full whitespace-nowrap shrink-0">
              {today}
            </span>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-3.5 bg-emerald-50/60 rounded-2xl border border-emerald-100">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold">
                  P
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">Present</p>
                  <p className="text-xs text-emerald-600 font-medium">On time & active</p>
                </div>
              </div>
              <span className="text-lg font-extrabold text-emerald-700">{presentCount}</span>
            </div>

            <div className="flex items-center justify-between p-3.5 bg-amber-50/60 rounded-2xl border border-amber-100">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center font-bold">
                  L
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">Late Arrival</p>
                  <p className="text-xs text-amber-600 font-medium">Checked in after {shiftStartFormatted}</p>
                </div>
              </div>
              <span className="text-lg font-extrabold text-amber-700">{lateCount}</span>
            </div>

            <div className="flex items-center justify-between p-3.5 bg-rose-50/60 rounded-2xl border border-rose-100">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center font-bold">
                  A
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">Absent</p>
                  <p className="text-xs text-rose-600 font-medium">Unexcused or missing</p>
                </div>
              </div>
              <span className="text-lg font-extrabold text-rose-700">{absentCount}</span>
            </div>

            <div className="flex items-center justify-between p-3.5 bg-indigo-50/60 rounded-2xl border border-indigo-100">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 text-[#5B32E5] flex items-center justify-center font-bold">
                  OL
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">On Leave</p>
                  <p className="text-xs text-indigo-600 font-medium">Approved time off</p>
                </div>
              </div>
              <span className="text-lg font-extrabold text-[#5B32E5]">{leaveCount}</span>
            </div>
          </div>

          <button
            onClick={() => setActiveTab('attendance')}
            className="w-full bg-[#5B32E5] hover:bg-[#4C24C9] text-white py-3.5 rounded-xl font-bold text-sm shadow-md transition-all cursor-pointer text-center"
          >
            Mark Daily Attendance
          </button>
        </div>
      </div>
    </div>
  );
};
