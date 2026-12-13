import React from 'react';
import { X, Bell, CheckCircle2, AlertTriangle, Clock } from 'lucide-react';
import { Employee, AttendanceRecord, CompanySettings } from '../types';
import { getDateString } from '../data/initialData';
import { formatTime12Hour } from '../utils/attendanceUtils';

interface NotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  companySettings: CompanySettings;
}

export interface NotificationItem {
  id: string;
  title: string;
  desc: string;
  time: string;
  type: 'warning' | 'success' | 'info';
}

export function buildTodayNotifications(
  employees: Employee[],
  attendanceRecords: AttendanceRecord[],
  companySettings: CompanySettings
): NotificationItem[] {
  const todayStr = getDateString(0);
  const eligibleIds = new Set(employees.filter((e) => e.status !== 'Inactive').map((e) => e.id));
  const todayRecords = attendanceRecords.filter(
    (r) => r.date === todayStr && eligibleIds.has(r.employeeId)
  );
  if (employees.length === 0 || todayRecords.length === 0) {
    return [];
  }

  const empById = new Map(employees.map((e) => [e.id, e]));
  const items: NotificationItem[] = [];

  todayRecords
    .filter((r) => r.status === 'Late')
    .slice(0, 5)
    .forEach((rec) => {
      const emp = empById.get(rec.employeeId);
      if (!emp) return;
      items.push({
        id: `late-${rec.id}`,
        title: 'Late Arrival Alert',
        desc: `${emp.name} checked in at ${rec.checkInTime ? formatTime12Hour(rec.checkInTime) : 'after shift start'} (Shift starts ${formatTime12Hour(companySettings.workStartTime)}).`,
        time: rec.date,
        type: 'warning',
      });
    });

  const leaveCount = todayRecords.filter((r) => r.status === 'Leave').length;
  if (leaveCount > 0) {
    items.push({
      id: `leave-summary-${todayStr}`,
      title: 'Staff On Leave Today',
      desc: `${leaveCount} team member${leaveCount === 1 ? ' is' : 's are'} marked on leave today.`,
      time: todayStr,
      type: 'info',
    });
  }

  const presentOrLate = todayRecords.filter((r) => r.status === 'Present' || r.status === 'Late').length;
  const activeCount = employees.filter((e) => e.status === 'Active').length;
  const rate = activeCount > 0 ? Math.round((presentOrLate / activeCount) * 100) : 0;

  items.push({
    id: `daily-summary-${todayStr}`,
    title: 'Daily Attendance Summary',
    desc: `Today's attendance rate is ${rate}% (${presentOrLate} of ${activeCount} active staff checked in).`,
    time: todayStr,
    type: 'success',
  });

  return items;
}

export const NotificationModal: React.FC<NotificationModalProps> = ({
  isOpen,
  onClose,
  employees,
  attendanceRecords,
  companySettings,
}) => {
  if (!isOpen) return null;

  const notifications = buildTodayNotifications(employees, attendanceRecords, companySettings);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white rounded-xl shadow-xl border border-slate-200/80 max-w-md w-full overflow-hidden animate-scale-up">
        <div className="px-5 py-4 bg-slate-50/70 border-b border-slate-200/80 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Bell className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-semibold text-slate-900">Notifications</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="w-8 h-8 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 max-h-96 overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <Bell className="w-4 h-4" />
              </div>
              <p className="text-sm font-semibold text-slate-800">No new notifications</p>
              <p className="text-xs text-slate-500">
                Attendance alerts and daily summaries will appear here once records are logged.
              </p>
            </div>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="p-3.5 bg-slate-50/80 rounded-lg border border-slate-200/80 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900 flex items-center space-x-2">
                    {n.type === 'warning' ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                    ) : n.type === 'success' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Clock className="w-3.5 h-3.5 text-indigo-600" />
                    )}
                    <span>{n.title}</span>
                  </span>
                  <span className="text-[11px] text-slate-400 font-medium tabular-nums">{n.time}</span>
                </div>
                <p className="text-xs text-slate-600 pl-5">{n.desc}</p>
              </div>
            ))
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-200/80 text-center">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
