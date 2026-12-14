import React, { useState, useEffect, useMemo } from 'react';
import {
  AttendanceRecord,
  CompanySettings,
  SelfEmployeeProfile,
} from '../types';
import {
  Clock,
  CheckCircle2,
  LogOut,
  LogIn,
  Loader2,
  CalendarDays,
  FileText,
} from 'lucide-react';
import {
  evaluateCheckInStatus,
  calculateShiftMetrics,
  formatTime12Hour,
  validateEmployeeSelfSubmission,
} from '../utils/attendanceUtils';
import { EmployeeAvatar } from './EmployeeAvatar';

interface EmployeeSelfAttendancePortalProps {
  employee: SelfEmployeeProfile;
  todayAttendanceRecords: AttendanceRecord[];
  companySettings: CompanySettings;
  todayDate: string;
  isSaving?: boolean;
  onSaveSelfAttendance: (record: AttendanceRecord, actionMessage?: string) => Promise<void> | void;
  onLogout: () => void;
  showToast: (message: string, type?: 'success' | 'error') => void;
}

function formatTime24FromDate(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function formatLiveClockFromDate(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const EmployeeSelfAttendancePortal: React.FC<EmployeeSelfAttendancePortalProps> = ({
  employee,
  todayAttendanceRecords,
  companySettings,
  todayDate,
  isSaving = false,
  onSaveSelfAttendance,
  onLogout,
  showToast,
}) => {
  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  const [noteInput, setNoteInput] = useState<string>('');
  const [isLeaveRequest, setIsLeaveRequest] = useState<boolean>(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowDate(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const liveTime24 = useMemo(() => formatTime24FromDate(nowDate), [nowDate]);
  const liveClockDisplay = useMemo(() => formatLiveClockFromDate(nowDate), [nowDate]);

  const existingTodayRecord = useMemo(
    () =>
      todayAttendanceRecords.find(
        (r) => r.employeeId === employee.id && r.date === todayDate
      ),
    [todayAttendanceRecords, employee.id, todayDate]
  );

  const { workStartTime, workEndTime, lateGraceMinutes = 0 } = companySettings;
  const liveEvaluatedStatus = evaluateCheckInStatus(liveTime24, workStartTime, lateGraceMinutes);

  const handleCheckInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (existingTodayRecord) return;

    if (isLeaveRequest) {
      const incoming: AttendanceRecord = {
        id: `att-${employee.id}-${todayDate}`,
        employeeId: employee.id,
        date: todayDate,
        status: 'Leave',
        notes: noteInput.trim() || 'On Leave',
        workingHours: 0,
        overtimeHours: 0,
      };
      const validated = validateEmployeeSelfSubmission(
        incoming,
        todayAttendanceRecords,
        employee.id,
        todayDate
      );
      if (!validated) {
        showToast('Invalid leave submission request.', 'error');
        return;
      }
      await onSaveSelfAttendance(validated, `Leave request submitted for ${todayDate}.`);
      setNoteInput('');
      return;
    }

    const checkIn24 = formatTime24FromDate(new Date());
    const evaluatedStatus = evaluateCheckInStatus(checkIn24, workStartTime, lateGraceMinutes);

    const incoming: AttendanceRecord = {
      id: `att-${employee.id}-${todayDate}`,
      employeeId: employee.id,
      date: todayDate,
      status: evaluatedStatus,
      checkInTime: checkIn24,
      checkOutTime: '',
      notes: noteInput.trim(),
      workingHours: 0,
      overtimeHours: 0,
    };

    const validated = validateEmployeeSelfSubmission(
      incoming,
      todayAttendanceRecords,
      employee.id,
      todayDate
    );
    if (!validated) {
      showToast('Attendance check-in validation failed.', 'error');
      return;
    }

    await onSaveSelfAttendance(
      validated,
      `Checked in as ${evaluatedStatus} at ${formatTime12Hour(checkIn24)}.`
    );
    setNoteInput('');
  };

  const handleCheckOutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!existingTodayRecord || existingTodayRecord.checkOutTime) return;

    const checkOut24 = formatTime24FromDate(new Date());
    const checkIn24 = existingTodayRecord.checkInTime || workStartTime;
    const metrics = calculateShiftMetrics(checkIn24, checkOut24, workStartTime, workEndTime);

    const incoming: AttendanceRecord = {
      ...existingTodayRecord,
      checkOutTime: checkOut24,
      workingHours: metrics.workingHours,
      overtimeHours: metrics.overtimeHours,
    };

    const validated = validateEmployeeSelfSubmission(
      incoming,
      todayAttendanceRecords,
      employee.id,
      todayDate
    );
    if (!validated) {
      showToast('Check-out validation failed.', 'error');
      return;
    }

    await onSaveSelfAttendance(
      validated,
      `Checked out at ${formatTime12Hour(checkOut24)} (${metrics.workingHours.toFixed(1)}h worked).`
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans text-slate-900 antialiased selection:bg-indigo-100 selection:text-indigo-700">
      {/* Compact Header */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 px-2 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0">
            <img
              src="/assets/aistudio/logo_24b51984.png"
              alt={`${companySettings.companyName} logo`}
              className="h-5 w-auto object-contain"
            />
          </div>
          <div className="min-w-0 leading-tight">
            <span className="text-sm sm:text-base font-semibold text-slate-900 tracking-tight block truncate">
              {companySettings.companyName}
            </span>
            <span className="text-[11px] font-medium text-slate-500 block truncate">
              Daily Check-In
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200/80">
            <Clock className="w-3.5 h-3.5 text-indigo-600" />
            <span>{liveClockDisplay}</span>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-slate-700 text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Switch / Logout</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-xl mx-auto p-4 sm:p-6 lg:p-8 space-y-5">
        {/* Clean Employee Identity Strip */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-3.5">
            <EmployeeAvatar
              name={employee.name}
              avatarUrl={employee.avatarUrl}
              sizeClass="w-12 h-12 sm:w-14 sm:h-14"
              textSizeClass="text-base sm:text-lg"
              className="border-2 border-indigo-100 shadow-xs shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
                  {employee.name}
                </h1>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap shrink-0">
                  {employee.status === 'On Leave' ? 'On Leave' : 'Active Staff'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                {employee.role} · {employee.department}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
            <div className="p-3 bg-slate-50/90 rounded-xl border border-slate-200/70">
              <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-400" />
                <span>Office Shift</span>
              </p>
              <p className="text-xs sm:text-sm font-semibold text-slate-900 mt-1 tabular-nums">
                {formatTime12Hour(workStartTime)} – {formatTime12Hour(workEndTime)}
              </p>
            </div>
            <div className="p-3 bg-slate-50/90 rounded-xl border border-slate-200/70">
              <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                <CalendarDays className="w-3 h-3 text-slate-400" />
                <span>Today&apos;s Date</span>
              </p>
              <p className="text-xs sm:text-sm font-semibold text-slate-900 mt-1 tabular-nums">
                {todayDate}
              </p>
            </div>
          </div>
        </div>

        {/* 1-Tap Live Check-In / Punch-Out Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-5">
          {!existingTodayRecord ? (
            <div className="space-y-5">
              {/* Segmented Toggle */}
              <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setIsLeaveRequest(false)}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    !isLeaveRequest
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Check In / Out
                </button>
                <button
                  type="button"
                  onClick={() => setIsLeaveRequest(true)}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    isLeaveRequest
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Request Leave
                </button>
              </div>

              <form onSubmit={handleCheckInSubmit} className="space-y-4">
                {!isLeaveRequest ? (
                  <div className="p-4 sm:p-5 rounded-xl bg-slate-50 border border-slate-200/80 text-center space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Current Office Time
                    </p>
                    <p className="text-2xl sm:text-3xl font-mono font-bold text-slate-900 tabular-nums tracking-tight">
                      {liveClockDisplay}
                    </p>
                    <div className="pt-1">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                          liveEvaluatedStatus === 'Present'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            liveEvaluatedStatus === 'Present' ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                        />
                        <span>
                          {liveEvaluatedStatus === 'Present'
                            ? 'On Time (Present)'
                            : `After Shift Start (Late · ${lateGraceMinutes}m grace)`}
                        </span>
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200/80 flex items-start gap-3">
                    <FileText className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-indigo-900">
                        Submitting Leave Request for {todayDate}
                      </p>
                      <p className="text-[11px] text-indigo-700 mt-0.5">
                        Your status for today will be recorded as On Leave and visible to Admin immediately.
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="self-checkin-notes" className="block text-xs font-semibold text-slate-700">
                    {isLeaveRequest ? 'Reason for Leave' : 'Note / Remarks (Optional)'}
                  </label>
                  <input
                    id="self-checkin-notes"
                    type="text"
                    required={isLeaveRequest}
                    placeholder={
                      isLeaveRequest
                        ? 'e.g. Sick Leave, Family Emergency, Personal'
                        : 'e.g. Traffic delay, Client visit, WFH'
                    }
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    className="w-full bg-white border border-slate-300 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 text-sm text-slate-900 rounded-xl px-4 py-2.5 outline-none transition-all"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSaving}
                  className={`w-full py-3.5 px-5 rounded-xl font-semibold text-sm text-white shadow-md transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
                    isLeaveRequest
                      ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/20'
                      : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                  }`}
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : isLeaveRequest ? (
                    <FileText className="w-4 h-4" />
                  ) : (
                    <LogIn className="w-4 h-4" />
                  )}
                  <span>
                    {isLeaveRequest
                      ? 'Submit Leave Request'
                      : `Check In Now (${formatTime12Hour(liveTime24)})`}
                  </span>
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Today's Recorded Summary */}
              <div className="p-4 sm:p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-emerald-950">
                        Today&apos;s Status:{' '}
                        <span>
                          {existingTodayRecord.status === 'Leave'
                            ? 'On Leave'
                            : existingTodayRecord.status}
                        </span>
                      </p>
                      <p className="text-xs text-emerald-700 mt-0.5 tabular-nums">
                        {existingTodayRecord.checkInTime
                          ? `Checked in at ${formatTime12Hour(existingTodayRecord.checkInTime)}`
                          : 'Recorded for today'}
                        {existingTodayRecord.checkOutTime
                          ? ` · Checked out at ${formatTime12Hour(existingTodayRecord.checkOutTime)}`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 whitespace-nowrap shrink-0 tabular-nums">
                    {existingTodayRecord.checkOutTime && existingTodayRecord.workingHours !== undefined
                      ? `${existingTodayRecord.workingHours.toFixed(1)}h`
                      : existingTodayRecord.status === 'Leave' || existingTodayRecord.status === 'Absent'
                        ? 'Closed'
                        : 'Checked In'}
                  </span>
                </div>

                {existingTodayRecord.notes && (
                  <p className="text-xs text-emerald-800 bg-white/70 px-3 py-2 rounded-lg border border-emerald-200/70">
                    Note: {existingTodayRecord.notes}
                  </p>
                )}

                {existingTodayRecord.checkOutTime && (
                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-emerald-200/70">
                    <div className="bg-white/80 rounded-lg px-3 py-2 border border-emerald-200/70">
                      <p className="text-[11px] text-emerald-700 font-medium">Working Hours</p>
                      <p className="text-sm font-mono font-bold text-emerald-950 tabular-nums">
                        {(existingTodayRecord.workingHours ?? 0).toFixed(1)} hrs
                      </p>
                    </div>
                    <div className="bg-white/80 rounded-lg px-3 py-2 border border-emerald-200/70">
                      <p className="text-[11px] text-emerald-700 font-medium">Overtime</p>
                      <p className="text-sm font-mono font-bold text-emerald-950 tabular-nums">
                        {(existingTodayRecord.overtimeHours ?? 0).toFixed(1)} hrs
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* 1-Tap Live Punch-Out when checked in but not yet checked out */}
              {!existingTodayRecord.checkOutTime &&
                existingTodayRecord.status !== 'Leave' &&
                existingTodayRecord.status !== 'Absent' && (
                  <form onSubmit={handleCheckOutSubmit} className="space-y-3 pt-1">
                    <div className="flex items-center justify-between text-xs text-slate-600 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200/80 tabular-nums">
                      <span>Current time for check-out</span>
                      <span className="font-mono font-semibold text-slate-900">{liveClockDisplay}</span>
                    </div>

                    <button
                      type="submit"
                      disabled={isSaving}
                      className="w-full bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white px-6 py-3.5 rounded-xl font-semibold text-sm transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {isSaving ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <LogOut className="w-4 h-4" />
                      )}
                      <span>Punch Out Now ({formatTime12Hour(liveTime24)})</span>
                    </button>
                  </form>
                )}

              {(existingTodayRecord.checkOutTime ||
                existingTodayRecord.status === 'Leave' ||
                existingTodayRecord.status === 'Absent') && (
                <p className="text-center text-xs text-slate-500">
                  Your attendance for {todayDate} is complete and locked.
                </p>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
