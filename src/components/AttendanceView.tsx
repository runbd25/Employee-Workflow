import React, { useState, useEffect } from 'react';
import { Employee, AttendanceRecord, AttendanceStatus, Department, CompanySettings } from '../types';
import {
  Calendar,
  Clock,
  Search,
  Save,
  Users,
  UserPlus,
  FileSpreadsheet,
  CheckCircle2,
  Loader2,
  Printer,
} from 'lucide-react';
import {
  evaluateCheckInStatus,
  calculateShiftMetrics,
  formatTime12Hour,
  parseTimeToMinutes,
  buildDailyReportData,
} from '../utils/attendanceUtils';
import { DailyAttendancePrintReport } from './DailyAttendancePrintReport';
import { EmployeeAvatar } from './EmployeeAvatar';

interface AttendanceViewProps {
  employees: Employee[];
  departments: Department[];
  attendanceRecords: AttendanceRecord[];
  companySettings: CompanySettings;
  globalSearchQuery?: string;
  onSaveAttendance: (dateRecords: AttendanceRecord[], selectedDate: string) => Promise<void> | void;
  onCheckOutRecord?: (record: AttendanceRecord) => Promise<void> | void;
  onSyncToGoogleSheets?: (recordsForDate: AttendanceRecord[], selectedDate: string) => Promise<void> | void;
  isSaving?: boolean;
  isSyncingSheets?: boolean;
  isGoogleSheetsSynced?: boolean;
  googleSheetsConfigured?: boolean;
  onNavigateToEmployees?: () => void;
  showToast: (message: string, type?: 'success' | 'error') => void;
  adminName?: string;
}

function getCurrentTime24(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function formatPrintTimestamp(date: Date): string {
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  employees,
  departments,
  attendanceRecords,
  companySettings,
  globalSearchQuery = '',
  onSaveAttendance,
  onCheckOutRecord,
  onSyncToGoogleSheets,
  isSaving = false,
  isSyncingSheets = false,
  isGoogleSheetsSynced = false,
  googleSheetsConfigured = false,
  onNavigateToEmployees,
  showToast,
  adminName = 'Administrator',
}) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [filterDept, setFilterDept] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [printedAt, setPrintedAt] = useState<string>(() => formatPrintTimestamp(new Date()));

  const { workStartTime, workEndTime, lateGraceMinutes = 0 } = companySettings;
  const defaultMetrics = calculateShiftMetrics(workStartTime, workEndTime, workStartTime, workEndTime);

  const [currentTime, setCurrentTime] = useState<string>(
    new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(
        new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const [dailyMap, setDailyMap] = useState<Record<string, Partial<AttendanceRecord>>>({});

  useEffect(() => {
    const map: Record<string, Partial<AttendanceRecord>> = {};
    employees.forEach((emp) => {
      const existing = attendanceRecords.find(
        (r) => r.employeeId === emp.id && r.date === selectedDate
      );
      if (existing) {
        const metrics =
          existing.status === 'Absent' || existing.status === 'Leave'
            ? { workingHours: 0, overtimeHours: 0 }
            : calculateShiftMetrics(
                existing.checkInTime,
                existing.checkOutTime,
                workStartTime,
                workEndTime
              );
        map[emp.id] = {
          ...existing,
          workingHours: existing.workingHours ?? metrics.workingHours,
          overtimeHours: existing.overtimeHours ?? metrics.overtimeHours,
        };
      } else if (emp.status === 'On Leave') {
        map[emp.id] = {
          employeeId: emp.id,
          date: selectedDate,
          status: 'Leave',
          checkInTime: undefined,
          checkOutTime: undefined,
          notes: '',
          workingHours: 0,
          overtimeHours: 0,
        };
      } else {
        const autoStatus = evaluateCheckInStatus(workStartTime, workStartTime, lateGraceMinutes);
        map[emp.id] = {
          employeeId: emp.id,
          date: selectedDate,
          status: autoStatus,
          checkInTime: workStartTime,
          checkOutTime: workEndTime,
          notes: '',
          workingHours: defaultMetrics.workingHours,
          overtimeHours: defaultMetrics.overtimeHours,
        };
      }
    });
    setDailyMap(map);
  }, [
    selectedDate,
    attendanceRecords,
    employees,
    workStartTime,
    workEndTime,
    lateGraceMinutes,
    defaultMetrics.workingHours,
    defaultMetrics.overtimeHours,
  ]);

  const buildRecordsForDate = (
    sourceMap: Record<string, Partial<AttendanceRecord>>
  ): AttendanceRecord[] => {
    return Object.entries(sourceMap).map(([empId, rec]) => ({
      id: `att-${empId}-${selectedDate}`,
      employeeId: empId,
      date: selectedDate,
      status: rec.status || 'Present',
      checkInTime: rec.checkInTime,
      checkOutTime: rec.checkOutTime,
      notes: rec.notes || '',
      workingHours: rec.workingHours ?? 0,
      overtimeHours: rec.overtimeHours ?? 0,
    }));
  };

  const handleStatusChange = (employeeId: string, status: AttendanceStatus) => {
    setDailyMap((prev) => {
      const current = prev[employeeId] || {};
      let checkIn = current.checkInTime;
      let checkOut = current.checkOutTime;
      let workingHours = current.workingHours ?? 0;
      let overtimeHours = current.overtimeHours ?? 0;

      if (status === 'Absent' || status === 'Leave') {
        checkIn = undefined;
        checkOut = undefined;
        workingHours = 0;
        overtimeHours = 0;
      } else {
        if (!checkIn) checkIn = workStartTime;
        if (!checkOut) checkOut = workEndTime;
        const metrics = calculateShiftMetrics(checkIn, checkOut, workStartTime, workEndTime);
        workingHours = metrics.workingHours;
        overtimeHours = metrics.overtimeHours;
      }

      return {
        ...prev,
        [employeeId]: {
          ...current,
          status,
          checkInTime: checkIn,
          checkOutTime: checkOut,
          workingHours,
          overtimeHours,
        },
      };
    });
  };

  const handleCheckInChange = (employeeId: string, newCheckIn: string) => {
    setDailyMap((prev) => {
      const current = prev[employeeId] || {};
      const checkOut = current.checkOutTime || workEndTime;
      const isValid = parseTimeToMinutes(newCheckIn) !== null;

      const updatedStatus = isValid
        ? evaluateCheckInStatus(newCheckIn, workStartTime, lateGraceMinutes)
        : current.status || 'Present';

      const metrics = isValid
        ? calculateShiftMetrics(newCheckIn, checkOut, workStartTime, workEndTime)
        : { workingHours: current.workingHours ?? 0, overtimeHours: current.overtimeHours ?? 0 };

      return {
        ...prev,
        [employeeId]: {
          ...current,
          status: updatedStatus,
          checkInTime: newCheckIn,
          workingHours: metrics.workingHours,
          overtimeHours: metrics.overtimeHours,
        },
      };
    });
  };

  const handleCheckOutChange = (employeeId: string, newCheckOut: string) => {
    setDailyMap((prev) => {
      const current = prev[employeeId] || {};
      const checkIn = current.checkInTime || workStartTime;
      const isValid = parseTimeToMinutes(newCheckOut) !== null;

      const metrics = isValid
        ? calculateShiftMetrics(checkIn, newCheckOut, workStartTime, workEndTime)
        : { workingHours: current.workingHours ?? 0, overtimeHours: current.overtimeHours ?? 0 };

      return {
        ...prev,
        [employeeId]: {
          ...current,
          checkOutTime: newCheckOut,
          workingHours: metrics.workingHours,
          overtimeHours: metrics.overtimeHours,
        },
      };
    });
  };

  const handleCheckInNow = (employeeId: string) => {
    const nowTime = getCurrentTime24();
    const autoStatus = evaluateCheckInStatus(nowTime, workStartTime, lateGraceMinutes);

    setDailyMap((prev) => {
      const current = prev[employeeId] || {};
      const checkOut = current.checkOutTime || workEndTime;
      const metrics = calculateShiftMetrics(nowTime, checkOut, workStartTime, workEndTime);

      return {
        ...prev,
        [employeeId]: {
          ...current,
          status: autoStatus,
          checkInTime: nowTime,
          checkOutTime: checkOut,
          workingHours: metrics.workingHours,
          overtimeHours: metrics.overtimeHours,
        },
      };
    });
  };

  const handleCheckOutNow = (employeeId: string) => {
    const nowTime = getCurrentTime24();
    const current = dailyMap[employeeId] || {};
    const checkIn = current.checkInTime || workStartTime;
    const metrics = calculateShiftMetrics(checkIn, nowTime, workStartTime, workEndTime);
    const updatedStatus =
      current.status || evaluateCheckInStatus(checkIn, workStartTime, lateGraceMinutes);

    const nextEntry: Partial<AttendanceRecord> = {
      ...current,
      employeeId,
      date: selectedDate,
      status: updatedStatus,
      checkInTime: checkIn,
      checkOutTime: nowTime,
      workingHours: metrics.workingHours,
      overtimeHours: metrics.overtimeHours,
    };

    setDailyMap((prev) => ({
      ...prev,
      [employeeId]: nextEntry,
    }));

    if (onCheckOutRecord) {
      const recordObj: AttendanceRecord = {
        id: `att-${employeeId}-${selectedDate}`,
        employeeId,
        date: selectedDate,
        status: updatedStatus,
        checkInTime: checkIn,
        checkOutTime: nowTime,
        notes: current.notes || '',
        workingHours: metrics.workingHours,
        overtimeHours: metrics.overtimeHours,
      };
      void onCheckOutRecord(recordObj);
    }
  };

  const handleNoteChange = (employeeId: string, notes: string) => {
    setDailyMap((prev) => ({
      ...prev,
      [employeeId]: {
        ...prev[employeeId],
        notes,
      },
    }));
  };

  const handleSaveAll = async () => {
    if (employees.length === 0) {
      showToast('Add employees before saving daily attendance.', 'error');
      return;
    }
    const recordsForDate = buildRecordsForDate(dailyMap);
    await onSaveAttendance(recordsForDate, selectedDate);
  };

  const handleManualGoogleSync = async () => {
    if (employees.length === 0) {
      showToast('Add employees before syncing attendance to Google Sheets.', 'error');
      return;
    }
    if (!onSyncToGoogleSheets) return;
    const recordsForDate = buildRecordsForDate(dailyMap);
    await onSyncToGoogleSheets(recordsForDate, selectedDate);
  };

  const markAllPresent = () => {
    if (employees.length === 0) return;
    const updated = { ...dailyMap };
    const status = evaluateCheckInStatus(workStartTime, workStartTime, lateGraceMinutes);
    employees.forEach((emp) => {
      if (emp.status === 'Active') {
        updated[emp.id] = {
          ...updated[emp.id],
          employeeId: emp.id,
          date: selectedDate,
          status,
          checkInTime: workStartTime,
          checkOutTime: workEndTime,
          workingHours: defaultMetrics.workingHours,
          overtimeHours: defaultMetrics.overtimeHours,
        };
      }
    });
    setDailyMap(updated);
    showToast('Marked all active employees as Present!', 'success');
  };

  const effectiveSearch = (searchQuery || globalSearchQuery).trim().toLowerCase();

  const filteredEmployees = employees.filter((emp) => {
    const matchesSearch =
      !effectiveSearch ||
      emp.name.toLowerCase().includes(effectiveSearch) ||
      emp.role.toLowerCase().includes(effectiveSearch) ||
      emp.department.toLowerCase().includes(effectiveSearch);
    const matchesDept = filterDept === 'All' || emp.department === filterDept;
    const currentRecStatus = dailyMap[emp.id]?.status || 'Present';
    const matchesStatus = filterStatus === 'All' || currentRecStatus === filterStatus;
    return matchesSearch && matchesDept && matchesStatus;
  });

  const totalStaff = employees.length;
  const presentCount = Object.values(dailyMap).filter((r) => r.status === 'Present').length;
  const lateCount = Object.values(dailyMap).filter((r) => r.status === 'Late').length;
  const absentCount = Object.values(dailyMap).filter((r) => r.status === 'Absent').length;
  const leaveCount = Object.values(dailyMap).filter((r) => r.status === 'Leave').length;

  const printReportSummary = buildDailyReportData(employees, dailyMap, workStartTime, workEndTime);

  const handlePrintDailyReport = () => {
    setPrintedAt(formatPrintTimestamp(new Date()));
    requestAnimationFrame(() => {
      window.print();
    });
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6 print:p-0 print:max-w-none print:space-y-0">
      <div className="space-y-5 sm:space-y-6 print:hidden">
        {/* Compact Attendance Header */}
        <div className="flex flex-col gap-3.5 pb-5 border-b border-slate-200/80">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">
                Daily Attendance Control
              </h2>
              {isGoogleSheetsSynced && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md border border-emerald-200">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Synced to Sheets</span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="inline-flex items-center gap-2 bg-white px-3 h-9 rounded-lg border border-slate-200">
                <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <input
                  type="date"
                  aria-label="Attendance date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent text-xs sm:text-sm font-medium text-slate-800 font-mono tabular-nums outline-none cursor-pointer"
                />
              </div>

              <div className="inline-flex items-center gap-1.5 bg-slate-900 text-white px-3 h-9 rounded-lg font-mono text-xs tabular-nums">
                <Clock className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
                <span>{currentTime}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <p className="text-xs text-slate-500 tabular-nums">
              Official shift {formatTime12Hour(workStartTime)} – {formatTime12Hour(workEndTime)} (
              {defaultMetrics.scheduledHours}h) · Auto-flags Late after{' '}
              {formatTime12Hour(workStartTime)}
              {lateGraceMinutes > 0 ? ` (+${lateGraceMinutes}m grace)` : ''}
            </p>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={markAllPresent}
                disabled={employees.length === 0}
                className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed text-slate-700 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Mark All Present
              </button>

              <button
                type="button"
                onClick={handleManualGoogleSync}
                disabled={employees.length === 0 || isSyncingSheets}
                title={
                  googleSheetsConfigured
                    ? 'Push today’s attendance to Google Sheets'
                    : 'Configure Google Sheets Webhook URL in Settings'
                }
                className="h-9 px-3 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed text-emerald-700 text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {isSyncingSheets ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                )}
                <span>{isSyncingSheets ? 'Syncing...' : 'Sync to Google Sheet'}</span>
              </button>

              <button
                type="button"
                onClick={handlePrintDailyReport}
                title="Print single-page A4 Daily Office Attendance Report"
                className="h-9 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5 shrink-0" />
                <span>Print Daily Report</span>
              </button>
            </div>
          </div>
        </div>

        {/* Quick Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <p className="text-[11px] font-medium text-slate-500">Total Staff</p>
            <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">{totalStaff}</p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <p className="text-[11px] font-medium text-emerald-700">Present</p>
            <p className="text-xl font-semibold text-emerald-700 mt-1 tabular-nums">{presentCount}</p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <p className="text-[11px] font-medium text-amber-700">Late</p>
            <p className="text-xl font-semibold text-amber-700 mt-1 tabular-nums">{lateCount}</p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
            <p className="text-[11px] font-medium text-rose-700">Absent</p>
            <p className="text-xl font-semibold text-rose-700 mt-1 tabular-nums">{absentCount}</p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 col-span-2 sm:col-span-1">
            <p className="text-[11px] font-medium text-indigo-700">On Leave</p>
            <p className="text-xl font-semibold text-indigo-700 mt-1 tabular-nums">{leaveCount}</p>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                aria-label="Search employee attendance"
                placeholder="Search employee..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg pl-9 pr-3 outline-none transition-colors"
              />
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
              <select
                aria-label="Filter attendance by department"
                value={filterDept}
                onChange={(e) => setFilterDept(e.target.value)}
                className="h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 text-xs sm:text-sm font-medium text-slate-700 rounded-lg px-3 outline-none"
              >
                <option value="All">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter attendance by status"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 text-xs sm:text-sm font-medium text-slate-700 rounded-lg px-3 outline-none"
              >
                <option value="All">All Statuses</option>
                <option value="Present">Present</option>
                <option value="Late">Late</option>
                <option value="Absent">Absent</option>
                <option value="Leave">Leave</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveAll}
            disabled={employees.length === 0 || isSaving}
            className="h-9 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 rounded-lg text-xs sm:text-sm font-medium transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isSaving ? 'Saving...' : 'Save Attendance'}</span>
          </button>
        </div>

        {/* Empty State or Attendance Views */}
        {employees.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200/80 p-10 sm:p-14 text-center space-y-3">
            <Users className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="max-w-md mx-auto space-y-1">
              <h4 className="text-base font-semibold text-slate-900">No employees added yet</h4>
              <p className="text-xs sm:text-sm text-slate-500">
                Add employees first to track daily attendance for the {formatTime12Hour(workStartTime)}{' '}
                – {formatTime12Hour(workEndTime)} shift.
              </p>
            </div>
            {onNavigateToEmployees && (
              <button
                type="button"
                onClick={onNavigateToEmployees}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Go to Employee List</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Card View (< md) */}
            <div className="md:hidden space-y-3">
              {filteredEmployees.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200/80 p-8 text-center text-xs text-slate-500">
                  No employees found matching the filter criteria.
                </div>
              ) : (
                filteredEmployees.map((emp) => {
                  const rec = dailyMap[emp.id] || {
                    status: 'Present' as AttendanceStatus,
                    checkInTime: workStartTime,
                    checkOutTime: workEndTime,
                    notes: '',
                    workingHours: defaultMetrics.workingHours,
                    overtimeHours: defaultMetrics.overtimeHours,
                  };
                  const currentStatus = rec.status || 'Present';
                  const overtime = rec.overtimeHours ?? 0;

                  return (
                    <div
                      key={emp.id}
                      className="bg-white rounded-xl border border-slate-200/80 p-4 space-y-3.5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <EmployeeAvatar
                            name={emp.name}
                            avatarUrl={emp.avatarUrl}
                            sizeClass="w-9 h-9"
                            textSizeClass="text-xs"
                            className="border border-slate-200"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {emp.name}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {emp.role} · {emp.department}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums shrink-0">
                          {currentStatus === 'Absent' || currentStatus === 'Leave'
                            ? '0.0 hrs'
                            : `${(rec.workingHours ?? 0).toFixed(1)} hrs`}
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-lg">
                        {(['Present', 'Late', 'Absent', 'Leave'] as AttendanceStatus[]).map((st) => {
                          const isSelected = currentStatus === st;
                          let activeClass = 'bg-white text-slate-900 font-semibold';
                          if (isSelected) {
                            if (st === 'Present') activeClass = 'bg-emerald-600 text-white font-semibold';
                            if (st === 'Late') activeClass = 'bg-amber-500 text-white font-semibold';
                            if (st === 'Absent') activeClass = 'bg-rose-600 text-white font-semibold';
                            if (st === 'Leave') activeClass = 'bg-indigo-600 text-white font-semibold';
                          }
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => handleStatusChange(emp.id, st)}
                              className={`py-1.5 text-xs rounded-md transition-colors cursor-pointer ${
                                isSelected ? activeClass : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {st}
                            </button>
                          );
                        })}
                      </div>

                      {currentStatus !== 'Absent' && currentStatus !== 'Leave' && (
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              aria-label={`Mobile check-in time for ${emp.name}`}
                              placeholder={workStartTime}
                              value={rec.checkInTime ?? ''}
                              onChange={(e) => handleCheckInChange(emp.id, e.target.value)}
                              className="flex-1 min-w-0 h-8 bg-slate-50 border border-slate-200 text-xs font-mono tabular-nums px-2 rounded-lg text-center outline-none focus:border-indigo-500"
                            />
                            <button
                              type="button"
                              onClick={() => handleCheckInNow(emp.id)}
                              className="h-8 px-2 text-[11px] bg-indigo-50 text-indigo-700 font-medium rounded-lg cursor-pointer shrink-0"
                            >
                              In Now
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              aria-label={`Mobile check-out time for ${emp.name}`}
                              placeholder={workEndTime}
                              value={rec.checkOutTime ?? ''}
                              onChange={(e) => handleCheckOutChange(emp.id, e.target.value)}
                              className="flex-1 min-w-0 h-8 bg-slate-50 border border-slate-200 text-xs font-mono tabular-nums px-2 rounded-lg text-center outline-none focus:border-indigo-500"
                            />
                            <button
                              type="button"
                              onClick={() => handleCheckOutNow(emp.id)}
                              className="h-8 px-2 text-[11px] bg-indigo-50 text-indigo-700 font-medium rounded-lg cursor-pointer shrink-0"
                            >
                              Out Now
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          aria-label={`Mobile notes for ${emp.name}`}
                          placeholder="Add note..."
                          value={rec.notes || ''}
                          onChange={(e) => handleNoteChange(emp.id, e.target.value)}
                          className="flex-1 h-8 bg-slate-50 border border-slate-200 focus:bg-white text-xs text-slate-800 px-3 rounded-lg outline-none focus:border-indigo-500"
                        />
                        {overtime > 0 && currentStatus !== 'Absent' && currentStatus !== 'Leave' && (
                          <span className="text-[11px] font-mono font-semibold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200 whitespace-nowrap">
                            +{overtime.toFixed(1)}h OT
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              <div className="bg-white rounded-xl border border-slate-200/80 p-4 flex flex-col gap-3">
                <p className="text-xs text-slate-500 tabular-nums text-center">
                  Showing {filteredEmployees.length} of {employees.length} employees for {selectedDate}
                </p>
                <button
                  type="button"
                  onClick={handleSaveAll}
                  disabled={isSaving}
                  className="w-full h-10 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-lg font-medium text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>{isSaving ? 'Saving...' : 'Save Daily Attendance'}</span>
                </button>
              </div>
            </div>

            {/* Desktop Table View (md+) */}
            <div className="hidden md:block bg-white rounded-xl border border-slate-200/80 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">Employee</th>
                      <th className="py-3 px-4">Department</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Check-In / Out</th>
                      <th className="py-3 px-4">Working Hours</th>
                      <th className="py-3 px-4">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredEmployees.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-10 text-slate-400 font-medium text-xs">
                          No employees found matching the filter criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredEmployees.map((emp) => {
                        const rec = dailyMap[emp.id] || {
                          status: 'Present' as AttendanceStatus,
                          checkInTime: workStartTime,
                          checkOutTime: workEndTime,
                          notes: '',
                          workingHours: defaultMetrics.workingHours,
                          overtimeHours: defaultMetrics.overtimeHours,
                        };
                        const currentStatus = rec.status || 'Present';
                        const overtime = rec.overtimeHours ?? 0;

                        return (
                          <tr key={emp.id} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2.5">
                                <EmployeeAvatar
                                  name={emp.name}
                                  avatarUrl={emp.avatarUrl}
                                  sizeClass="w-8 h-8"
                                  textSizeClass="text-xs"
                                  className="border border-slate-200"
                                />
                                <div className="min-w-0">
                                  <p className="font-semibold text-slate-900 text-xs sm:text-sm leading-tight whitespace-nowrap">
                                    {emp.name}
                                  </p>
                                  <p className="text-xs text-slate-500 whitespace-nowrap">
                                    {emp.role}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap text-xs font-medium text-slate-600">
                              {emp.department}
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 gap-0.5">
                                {(['Present', 'Late', 'Absent', 'Leave'] as AttendanceStatus[]).map(
                                  (st) => {
                                    const isSelected = currentStatus === st;
                                    let activeClass = 'bg-white text-slate-900 font-semibold';
                                    if (isSelected) {
                                      if (st === 'Present')
                                        activeClass = 'bg-emerald-600 text-white font-semibold';
                                      if (st === 'Late')
                                        activeClass = 'bg-amber-500 text-white font-semibold';
                                      if (st === 'Absent')
                                        activeClass = 'bg-rose-600 text-white font-semibold';
                                      if (st === 'Leave')
                                        activeClass = 'bg-indigo-600 text-white font-semibold';
                                    }
                                    return (
                                      <button
                                        key={st}
                                        type="button"
                                        onClick={() => handleStatusChange(emp.id, st)}
                                        className={`px-2 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                                          isSelected
                                            ? activeClass
                                            : 'text-slate-600 hover:text-slate-900 font-medium'
                                        }`}
                                      >
                                        {st}
                                      </button>
                                    );
                                  }
                                )}
                              </div>
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap">
                              {currentStatus === 'Absent' || currentStatus === 'Leave' ? (
                                <span className="text-xs text-slate-400 italic">N/A</span>
                              ) : (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    aria-label={`Check-in time for ${emp.name}`}
                                    placeholder={workStartTime}
                                    value={rec.checkInTime ?? ''}
                                    onChange={(e) => handleCheckInChange(emp.id, e.target.value)}
                                    className="w-14 h-7 bg-slate-50 border border-slate-200 text-xs font-mono tabular-nums font-medium px-1.5 rounded-md text-center outline-none focus:bg-white focus:border-indigo-500"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleCheckInNow(emp.id)}
                                    className="h-7 text-[11px] bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium px-1.5 rounded-md cursor-pointer"
                                    title="Set current time and auto-detect late status"
                                  >
                                    Now
                                  </button>

                                  <span className="text-slate-300 mx-0.5">-</span>

                                  <input
                                    type="text"
                                    aria-label={`Check-out time for ${emp.name}`}
                                    placeholder={workEndTime}
                                    value={rec.checkOutTime ?? ''}
                                    onChange={(e) => handleCheckOutChange(emp.id, e.target.value)}
                                    className="w-14 h-7 bg-slate-50 border border-slate-200 text-xs font-mono tabular-nums font-medium px-1.5 rounded-md text-center outline-none focus:bg-white focus:border-indigo-500"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleCheckOutNow(emp.id)}
                                    className="h-7 text-[11px] bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium px-1.5 rounded-md cursor-pointer"
                                    title="Set current check-out time and auto-sync"
                                  >
                                    Now
                                  </button>
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                              {currentStatus === 'Absent' || currentStatus === 'Leave' ? (
                                <span className="text-slate-400">0.0 hrs</span>
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  <span>{(rec.workingHours ?? 0).toFixed(1)} hrs</span>
                                  {overtime > 0 && (
                                    <span className="text-[11px] font-sans font-medium bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded-md border border-emerald-200 whitespace-nowrap">
                                      +{overtime.toFixed(1)}h OT
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-4 min-w-[130px]">
                              <input
                                type="text"
                                aria-label={`Notes for ${emp.name}`}
                                placeholder="Add note..."
                                value={rec.notes || ''}
                                onChange={(e) => handleNoteChange(emp.id, e.target.value)}
                                className="w-full h-8 bg-slate-50 border border-slate-200/80 hover:border-slate-300 focus:bg-white focus:border-indigo-500 text-xs text-slate-800 px-2.5 rounded-md outline-none transition-colors"
                              />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="px-5 py-4 bg-slate-50/60 border-t border-slate-200/80 flex items-center justify-between">
                <p className="text-xs text-slate-500 tabular-nums">
                  Showing {filteredEmployees.length} of {employees.length} employees for{' '}
                  {selectedDate}
                </p>
                <button
                  type="button"
                  onClick={handleSaveAll}
                  disabled={isSaving}
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white px-4 py-2 rounded-lg font-medium text-xs sm:text-sm transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>{isSaving ? 'Saving...' : 'Save Daily Attendance'}</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Dedicated Single-Page A4 Printable Report */}
      <DailyAttendancePrintReport
        companyName={companySettings.companyName}
        selectedDate={selectedDate}
        workStartTime={workStartTime}
        workEndTime={workEndTime}
        summary={printReportSummary}
        adminName={adminName}
        printedAt={printedAt}
      />
    </div>
  );
};
