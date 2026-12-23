import React from 'react';
import { Employee, AttendanceRecord, CompanySettings } from '../types';
import {
  Users,
  UserCheck,
  Clock,
  UserX,
  ArrowRight,
  Plus,
  CalendarCheck,
} from 'lucide-react';
import { getDateString } from '../data/initialData';
import { formatTime12Hour } from '../utils/attendanceUtils';
import { PunchInLocationMap } from './PunchInLocationMap';

interface DashboardProps {
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  companySettings: CompanySettings;
  quotaExceeded?: boolean;
  setActiveTab: (tab: string) => void;
  onOpenAddEmployee: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  employees,
  attendanceRecords,
  companySettings,
  quotaExceeded = false,
  setActiveTab,
  onOpenAddEmployee,
}) => {
  const today = getDateString(0);
  const formattedHeaderDate = new Date(`${today}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const activeEmployees = employees.filter((e) => e.status === 'Active');
  const nonInactiveIds = new Set(
    employees.filter((e) => e.status !== 'Inactive').map((e) => e.id)
  );
  const todayRecords = attendanceRecords.filter(
    (r) => r.date === today && nonInactiveIds.has(r.employeeId)
  );

  const presentCount = todayRecords.filter((r) => r.status === 'Present').length;
  const lateCount = todayRecords.filter((r) => r.status === 'Late').length;
  const absentCount = todayRecords.filter((r) => r.status === 'Absent').length;
  const leaveCount = todayRecords.filter((r) => r.status === 'Leave').length;

  const totalActive = activeEmployees.length;
  const attendanceRate =
    totalActive > 0 ? Math.round(((presentCount + lateCount) / totalActive) * 100) : 0;

  // Past 7 days attendance trend
  const past7Days = Array.from({ length: 7 }, (_, i) => {
    const d = getDateString(6 - i);
    const dayName = new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short' });
    const dayRecs = attendanceRecords.filter((r) => r.date === d);
    const present = dayRecs.filter((r) => r.status === 'Present' || r.status === 'Late').length;
    return { date: d, day: dayName, present };
  });

  const maxPresent = Math.max(...past7Days.map((d) => d.present), totalActive || 1);
  const shiftStartFormatted = formatTime12Hour(companySettings.workStartTime);
  const shiftEndFormatted = formatTime12Hour(companySettings.workEndTime);

  const breakdownDenominator = Math.max(totalActive, employees.length, 1);
  const breakdownItems = [
    {
      label: 'Present',
      description: 'On time & checked in',
      count: presentCount,
      barColor: 'bg-emerald-500',
      textColor: 'text-emerald-700',
      dotColor: 'bg-emerald-500',
    },
    {
      label: 'Late Arrival',
      description: `After ${shiftStartFormatted}`,
      count: lateCount,
      barColor: 'bg-amber-500',
      textColor: 'text-amber-700',
      dotColor: 'bg-amber-500',
    },
    {
      label: 'Absent',
      description: 'Unexcused or missing',
      count: absentCount,
      barColor: 'bg-rose-500',
      textColor: 'text-rose-700',
      dotColor: 'bg-rose-500',
    },
    {
      label: 'On Leave',
      description: 'Approved time off',
      count: leaveCount,
      barColor: 'bg-indigo-500',
      textColor: 'text-indigo-700',
      dotColor: 'bg-indigo-500',
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6">
      {/* Compact Enterprise Page Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div className="space-y-1.5 min-w-0">
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">
            Dashboard Overview
          </h2>
          <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 bg-white border border-slate-200/90 px-2.5 py-1 rounded-md tabular-nums">
            <span>{formattedHeaderDate}</span>
            <span className="text-slate-300" aria-hidden="true">•</span>
            <span>
              Shift {shiftStartFormatted} – {shiftEndFormatted}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('attendance')}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <CalendarCheck className="w-4 h-4 text-slate-500 shrink-0" />
            <span>Manage Attendance</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddEmployee}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Employee</span>
          </button>
        </div>
      </div>

      {/* 4 Compact Tabular KPI Stat Cards (2x2 on mobile, 4 cols on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 truncate">Total Employees</span>
            <Users className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight tabular-nums">
            {employees.length}
          </div>
          <p className="text-xs font-medium text-emerald-600 tabular-nums truncate">
            {activeEmployees.length} active staff
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 truncate">Today&apos;s Attendance</span>
            <UserCheck className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight tabular-nums">
            {attendanceRate}%
          </div>
          <p className="text-xs font-medium text-indigo-600 tabular-nums truncate">
            {presentCount + lateCount} of {totalActive} checked in
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 truncate">Late Arrivals</span>
            <Clock className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight tabular-nums">
            {lateCount}
          </div>
          <p
            className={`text-xs font-medium tabular-nums truncate ${
              lateCount > 0 ? 'text-amber-600' : 'text-slate-500'
            }`}
          >
            {lateCount === 0 ? 'All on schedule' : `After ${shiftStartFormatted}`}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 truncate">Absent / Leave</span>
            <UserX className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight tabular-nums">
            {absentCount + leaveCount}
          </div>
          <p className="text-xs font-medium text-slate-500 tabular-nums truncate">
            {absentCount} absent · {leaveCount} leave
          </p>
        </div>
      </div>

      {/* 12-Column Analytics & Breakdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-stretch">
        {/* 7-Day Attendance Trend (8 Columns on Desktop) */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                7-Day Attendance Trend
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Daily checked-in headcount across the last 7 days
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Detailed Analytics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {employees.length === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 rounded-lg p-6 space-y-3 bg-slate-50/40">
              <Users className="w-6 h-6 text-slate-400" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-800">No attendance history yet</p>
                <p className="text-xs text-slate-500 max-w-xs">
                  Add your first employee to start tracking daily check-ins and 7-day trends.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAddEmployee}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer"
              >
                + Add Employee
              </button>
            </div>
          ) : (
            <div className="relative h-56 flex items-end justify-between gap-2 sm:gap-4 pt-8 pb-2 border-b border-slate-100">
              {/* Subtle horizontal reference lines */}
              <div className="pointer-events-none absolute inset-x-0 top-8 bottom-8 flex flex-col justify-between">
                <div className="border-t border-dashed border-slate-100 w-full" />
                <div className="border-t border-dashed border-slate-100 w-full" />
                <div className="border-t border-dashed border-slate-100 w-full" />
              </div>

              {past7Days.map((item, idx) => {
                const heightPercent =
                  item.present > 0 ? Math.round((item.present / maxPresent) * 100) : 0;
                const isToday = idx === past7Days.length - 1;
                return (
                  <div
                    key={item.date}
                    className="relative z-10 flex-1 flex flex-col items-center h-full justify-end group"
                  >
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 mb-1.5 opacity-90">
                      {item.present}
                    </span>
                    <div
                      style={{ height: `${Math.max(heightPercent, item.present > 0 ? 10 : 3)}%` }}
                      title={`${item.date}: ${item.present} staff present`}
                      className={`w-full max-w-[36px] rounded-t-md transition-colors duration-150 ${
                        item.present === 0
                          ? 'bg-slate-100'
                          : isToday
                            ? 'bg-indigo-600'
                            : 'bg-slate-200 group-hover:bg-indigo-400'
                      }`}
                    />
                    <span
                      className={`text-[11px] mt-2.5 tabular-nums ${
                        isToday ? 'font-semibold text-indigo-600' : 'font-medium text-slate-500'
                      }`}
                    >
                      {item.day}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1 tabular-nums">
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600 inline-block" />
              <span>Today&apos;s live bar</span>
            </span>
            <span>Active pool: {totalActive} staff</span>
          </div>
        </div>

        {/* Today's Breakdown Panel (4 Columns on Desktop) */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 whitespace-nowrap">
              Today&apos;s Breakdown
            </h3>
            <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
              {today}
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {breakdownItems.map((row) => {
              const pct = Math.min(100, Math.round((row.count / breakdownDenominator) * 100));
              return (
                <div key={row.label} className="py-3 first:pt-1 last:pb-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${row.dotColor}`} />
                      <span className="text-xs sm:text-sm font-medium text-slate-800 truncate">
                        {row.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className={`text-sm font-semibold font-mono ${row.textColor}`}>
                        {row.count}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 pl-4">
                    <span className="text-[11px] text-slate-500 truncate">{row.description}</span>
                    <div className="w-16 h-1.5 rounded-full bg-slate-100 overflow-hidden shrink-0">
                      <div
                        className={`h-full rounded-full ${row.barColor}`}
                        style={{ width: `${row.count > 0 ? Math.max(pct, 8) : 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('attendance')}
            className="w-full bg-slate-900 hover:bg-slate-800 text-white py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-center"
          >
            Mark Daily Attendance
          </button>
        </div>
      </div>

      {/* Live Mobile Punch-In GPS Map */}
      <PunchInLocationMap
        employees={employees}
        todayRecords={todayRecords}
        todayDate={today}
        quotaExceeded={quotaExceeded}
        onOpenAttendance={() => setActiveTab('attendance')}
      />
    </div>
  );
};
