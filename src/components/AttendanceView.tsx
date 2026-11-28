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

  // Live Clock
  const [currentTime, setCurrentTime] = useState<string>(
    new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Local editable state for current selected date
  const [dailyMap, setDailyMap] = useState<Record<string, Partial<AttendanceRecord>>>({});

  useEffect(() => {
    const map: Record<string, Partial<AttendanceRecord>> = {};
    employees.forEach((emp) => {
      const existing = attendanceRecords.find((r) => r.employeeId === emp.id && r.date === selectedDate);
      if (existing) {
        const metrics =
          existing.status === 'Absent' || existing.status === 'Leave'
            ? { workingHours: 0, overtimeHours: 0 }
            : calculateShiftMetrics(existing.checkInTime, existing.checkOutTime, workStartTime, workEndTime);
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

  const buildRecordsForDate = (sourceMap: Record<string, Partial<AttendanceRecord>>): AttendanceRecord[] => {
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
    const updatedStatus = current.status || evaluateCheckInStatus(checkIn, workStartTime, lateGraceMinutes);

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

  // Filtered employees
  const filteredEmployees = employees.filter((emp) => {
    const matchesSearch =
      emp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.role.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = filterDept === 'All' || emp.department === filterDept;
    const currentRecStatus = dailyMap[emp.id]?.status || 'Present';
    const matchesStatus = filterStatus === 'All' || currentRecStatus === filterStatus;
    return matchesSearch && matchesDept && matchesStatus;
  });

  // Summary counts for selected date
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
    <div className="p-8 pb-8 space-y-8 max-w-7xl mx-auto print:p-0 print:max-w-none print:space-y-0">
      <div className="space-y-8 print:hidden">
      {/* Top Banner with Date, Official Shift & Live Clock */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-[#5B32E5] flex items-center justify-center shrink-0">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-bold text-slate-900">Daily Attendance Control</h3>
              <span className="text-xs font-bold bg-purple-50 text-[#5B32E5] px-2.5 py-0.5 rounded-md border border-purple-100">
                Official Shift: {formatTime12Hour(workStartTime)} – {formatTime12Hour(workEndTime)} ({defaultMetrics.scheduledHours}h)
              </span>
              {isGoogleSheetsSynced && (
                <span className="inline-flex items-center space-x-1 text-xs font-bold bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-md border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Synced with Google Sheets</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Auto-flags Late check-ins after {formatTime12Hour(workStartTime)}
              {lateGraceMinutes > 0 ? ` (+${lateGraceMinutes}m grace period)` : ''} and calculates overtime beyond {defaultMetrics.scheduledHours}h
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          {/* Date Selector */}
          <div className="flex items-center space-x-2 bg-slate-100 px-3.5 py-2 rounded-xl border border-slate-200">
            <Calendar className="w-4 h-4 text-slate-500" />
            <input
              type="date"
              aria-label="Attendance date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-sm font-semibold text-slate-800 outline-none cursor-pointer"
            />
          </div>

          {/* Live Clock Badge */}
          <div className="flex items-center space-x-2 bg-slate-900 text-white px-4 py-2.5 rounded-xl font-mono text-xs shadow-sm">
            <Clock className="w-4 h-4 text-purple-400 animate-pulse" />
            <span>{currentTime}</span>
          </div>

          <button
            type="button"
            onClick={markAllPresent}
            disabled={employees.length === 0}
            className="bg-purple-50 hover:bg-purple-100 disabled:opacity-50 disabled:cursor-not-allowed text-[#5B32E5] px-4 py-2.5 rounded-xl font-bold text-sm transition-colors cursor-pointer"
          >
            Mark All Present
          </button>

          <button
            type="button"
            onClick={handleManualGoogleSync}
            disabled={employees.length === 0 || isSyncingSheets}
            title={googleSheetsConfigured ? 'Push today’s attendance to Google Sheets' : 'Configure Google Sheets Webhook URL in Settings'}
            className="bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed text-emerald-700 border border-emerald-200 px-4 py-2.5 rounded-xl font-bold text-sm transition-colors flex items-center space-x-2 cursor-pointer whitespace-nowrap"
          >
            {isSyncingSheets ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-4 h-4" />
            )}
            <span>{isSyncingSheets ? 'Syncing...' : 'Sync to Google Sheet'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrintDailyReport}
            title="Print single-page A4 Daily Office Attendance Report"
            className="bg-[#5B32E5] hover:bg-[#4C24C9] text-white px-4 py-2.5 rounded-xl font-bold text-sm shadow-md transition-all flex items-center space-x-2 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>Print Daily Report</span>
          </button>
        </div>
      </div>

      {/* Quick Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs text-center">
          <p className="text-xs font-semibold text-slate-400 uppercase">Total Staff</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{totalStaff}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs text-center">
          <p className="text-xs font-semibold text-emerald-600 uppercase">Present</p>
          <p className="text-2xl font-extrabold text-emerald-600 mt-1">{presentCount}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs text-center">
          <p className="text-xs font-semibold text-amber-600 uppercase">Late</p>
          <p className="text-2xl font-extrabold text-amber-600 mt-1">{lateCount}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs text-center">
          <p className="text-xs font-semibold text-rose-600 uppercase">Absent</p>
          <p className="text-2xl font-extrabold text-rose-600 mt-1">{absentCount}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs text-center col-span-2 sm:col-span-1">
          <p className="text-xs font-semibold text-indigo-600 uppercase">On Leave</p>
          <p className="text-2xl font-extrabold text-[#5B32E5] mt-1">{leaveCount}</p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center space-x-3 w-full md:w-auto">
          {/* Search */}
          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search employee attendance"
              placeholder="Search employee..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-100 border border-transparent focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl pl-10 pr-4 py-2 outline-none transition-all"
            />
          </div>

          {/* Dept Filter */}
          <select
            aria-label="Filter attendance by department"
            value={filterDept}
            onChange={(e) => setFilterDept(e.target.value)}
            className="bg-slate-100 border border-transparent focus:border-[#5B32E5] text-sm font-semibold text-slate-700 rounded-xl px-4 py-2 outline-none"
          >
            <option value="All">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.name}>{d.name}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center space-x-3 w-full md:w-auto justify-end">
          {/* Status Filter */}
          <select
            aria-label="Filter attendance by status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-slate-100 border border-transparent focus:border-[#5B32E5] text-sm font-semibold text-slate-700 rounded-xl px-4 py-2 outline-none"
          >
            <option value="All">All Statuses</option>
            <option value="Present">Present</option>
            <option value="Late">Late</option>
            <option value="Absent">Absent</option>
            <option value="Leave">Leave</option>
          </select>

          <button
            type="button"
            onClick={handleSaveAll}
            disabled={employees.length === 0 || isSaving}
            className="bg-[#5B32E5] hover:bg-[#4C24C9] disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-2.5 rounded-xl font-bold text-sm shadow-md transition-all flex items-center space-x-2 cursor-pointer"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isSaving ? 'Saving...' : 'Save Attendance'}</span>
          </button>
        </div>
      </div>

      {/* Attendance Table or Clean Empty State */}
      {employees.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-16 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-purple-50 text-[#5B32E5] flex items-center justify-center mx-auto">
            <Users className="w-8 h-8" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h4 className="text-lg font-bold text-slate-900">No employees added yet</h4>
            <p className="text-sm text-slate-500">
              No employees added yet. Add employees first to track daily attendance for the {formatTime12Hour(workStartTime)} – {formatTime12Hour(workEndTime)} shift.
            </p>
          </div>
          {onNavigateToEmployees && (
            <button
              type="button"
              onClick={onNavigateToEmployees}
              className="bg-[#5B32E5] hover:bg-[#4C24C9] text-white px-5 py-2.5 rounded-xl font-bold text-sm shadow-md transition-all inline-flex items-center space-x-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Go to Employee List</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-4 px-3">Employee</th>
                  <th className="py-4 px-3">Department</th>
                  <th className="py-4 px-3">Status</th>
                  <th className="py-4 px-3">Check-In / Out</th>
                  <th className="py-4 px-3">Working Hours</th>
                  <th className="py-4 px-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-slate-400 font-medium">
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
                      <tr key={emp.id} className="hover:bg-slate-50/50 transition-colors">
                        {/* Employee info */}
                        <td className="py-4 px-3">
                          <div className="flex items-center space-x-2.5">
                            <EmployeeAvatar
                              name={emp.name}
                              avatarUrl={emp.avatarUrl}
                              sizeClass="w-9 h-9"
                              textSizeClass="text-xs"
                              className="ring-2 ring-slate-100"
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 leading-tight whitespace-nowrap">{emp.name}</p>
                              <p className="text-xs text-slate-400 font-medium whitespace-nowrap">{emp.role}</p>
                            </div>
                          </div>
                        </td>

                        {/* Department */}
                        <td className="py-4 px-3 whitespace-nowrap">
                          <span className="text-xs font-semibold bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full">
                            {emp.department}
                          </span>
                        </td>

                        {/* Status Toggle Buttons */}
                        <td className="py-4 px-3 whitespace-nowrap">
                          <div className="inline-flex rounded-xl bg-slate-100 p-1 space-x-0.5">
                            {(['Present', 'Late', 'Absent', 'Leave'] as AttendanceStatus[]).map((st) => {
                              const isSelected = currentStatus === st;
                              let activeClass = 'bg-white text-slate-900 shadow-xs font-bold';
                              if (isSelected) {
                                if (st === 'Present') activeClass = 'bg-emerald-600 text-white shadow-xs font-bold';
                                if (st === 'Late') activeClass = 'bg-amber-500 text-white shadow-xs font-bold';
                                if (st === 'Absent') activeClass = 'bg-rose-600 text-white shadow-xs font-bold';
                                if (st === 'Leave') activeClass = 'bg-[#5B32E5] text-white shadow-xs font-bold';
                              }
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => handleStatusChange(emp.id, st)}
                                  className={`px-2 py-1 text-xs rounded-lg transition-all cursor-pointer ${
                                    isSelected ? activeClass : 'text-slate-500 hover:text-slate-900 font-medium'
                                  }`}
                                >
                                  {st}
                                </button>
                              );
                            })}
                          </div>
                        </td>

                        {/* Check-In / Check-Out Timestamp controls */}
                        <td className="py-4 px-3 whitespace-nowrap">
                          {currentStatus === 'Absent' || currentStatus === 'Leave' ? (
                            <span className="text-xs text-slate-400 font-medium italic">N/A</span>
                          ) : (
                            <div className="flex items-center space-x-1">
                              <div className="flex flex-col">
                                <span className="text-[10px] text-slate-400 font-bold uppercase">In</span>
                                <input
                                  type="text"
                                  aria-label={`Check-in time for ${emp.name}`}
                                  placeholder={workStartTime}
                                  value={rec.checkInTime ?? ''}
                                  onChange={(e) => handleCheckInChange(emp.id, e.target.value)}
                                  className="w-14 bg-slate-100 text-xs font-mono font-semibold px-1.5 py-1 rounded-lg text-center outline-none focus:bg-white focus:ring-1 ring-[#5B32E5]"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCheckInNow(emp.id)}
                                className="text-[11px] bg-purple-50 hover:bg-purple-100 text-[#5B32E5] font-semibold px-1.5 py-1 rounded-lg mt-4 cursor-pointer"
                                title="Set current time and auto-detect late status"
                              >
                                Now
                              </button>

                              <span className="text-slate-300 font-bold mt-4">-</span>

                              <div className="flex flex-col">
                                <span className="text-[10px] text-slate-400 font-bold uppercase">Out</span>
                                <input
                                  type="text"
                                  aria-label={`Check-out time for ${emp.name}`}
                                  placeholder={workEndTime}
                                  value={rec.checkOutTime ?? ''}
                                  onChange={(e) => handleCheckOutChange(emp.id, e.target.value)}
                                  className="w-14 bg-slate-100 text-xs font-mono font-semibold px-1.5 py-1 rounded-lg text-center outline-none focus:bg-white focus:ring-1 ring-[#5B32E5]"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCheckOutNow(emp.id)}
                                className="text-[11px] bg-purple-50 hover:bg-purple-100 text-[#5B32E5] font-semibold px-1.5 py-1 rounded-lg mt-4 cursor-pointer"
                                title="Set current check-out time and auto-sync"
                              >
                                Now
                              </button>
                            </div>
                          )}
                        </td>

                        {/* Working Hours & Overtime */}
                        <td className="py-4 px-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                          {currentStatus === 'Absent' || currentStatus === 'Leave' ? (
                            <span className="text-slate-400">0.0 hrs</span>
                          ) : (
                            <div className="flex items-center space-x-1.5">
                              <span>{(rec.workingHours ?? 0).toFixed(1)} hrs</span>
                              {overtime > 0 && (
                                <span className="text-[11px] font-sans font-bold bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded-md border border-emerald-200 whitespace-nowrap">
                                  +{overtime.toFixed(1)}h OT
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Notes */}
                        <td className="py-4 px-3 min-w-[130px]">
                          <input
                            type="text"
                            aria-label={`Notes for ${emp.name}`}
                            placeholder="Add note..."
                            value={rec.notes || ''}
                            onChange={(e) => handleNoteChange(emp.id, e.target.value)}
                            className="w-full bg-slate-100/70 hover:bg-slate-100 focus:bg-white text-xs text-slate-800 px-3 py-2 rounded-xl outline-none focus:ring-1 ring-[#5B32E5] transition-all"
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="p-6 bg-slate-50/50 border-t border-slate-200 flex items-center justify-between">
            <p className="text-xs text-slate-500 font-medium">
              Showing {filteredEmployees.length} of {employees.length} employees for {selectedDate}
            </p>
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={isSaving}
              className="bg-[#5B32E5] hover:bg-[#4C24C9] disabled:opacity-60 text-white px-6 py-3 rounded-xl font-bold text-sm shadow-md transition-all flex items-center space-x-2 cursor-pointer"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{isSaving ? 'Saving...' : 'Save Daily Attendance'}</span>
            </button>
          </div>
        </div>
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
