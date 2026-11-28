import { AttendanceRecord, AttendanceStatus, Employee } from '../types';

/**
 * Parses a "HH:mm" 24-hour string into total minutes since midnight.
 * Returns null if the input is not a valid 24-hour time.
 */
export function parseTimeToMinutes(timeStr?: string): number | null {
  if (!timeStr) return null;
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(timeStr.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

/**
 * Formats a 24-hour "HH:mm" string into "h:mm AM/PM" (e.g. "10:00" -> "10:00 AM", "19:00" -> "7:00 PM").
 */
export function formatTime12Hour(time24: string): string {
  const mins = parseTimeToMinutes(time24);
  if (mins === null) return time24;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

/**
 * Automatically evaluates whether a check-in time is 'Present' or 'Late'
 * against the official workStartTime + configurable grace period (in minutes).
 * Default office start is 10:00 AM with 0 grace minutes:
 * - <= 10:00 -> 'Present'
 * - > 10:00  -> 'Late'
 */
export function evaluateCheckInStatus(
  checkInTime: string,
  workStartTime: string = '10:00',
  graceMinutes: number = 0
): Extract<AttendanceStatus, 'Present' | 'Late'> {
  const checkInMins = parseTimeToMinutes(checkInTime);
  const startMins = parseTimeToMinutes(workStartTime);

  if (checkInMins === null || startMins === null) {
    return 'Present';
  }

  const cutoff = startMins + Math.max(0, Math.floor(graceMinutes));
  return checkInMins > cutoff ? 'Late' : 'Present';
}

/**
 * Computes scheduled shift duration, actual working hours, and overtime hours
 * based on the official workStartTime (10:00) and workEndTime (19:00) schedule.
 */
export function calculateShiftMetrics(
  checkInTime: string | undefined,
  checkOutTime: string | undefined,
  workStartTime: string = '10:00',
  workEndTime: string = '19:00'
): { scheduledHours: number; workingHours: number; overtimeHours: number } {
  const startMins = parseTimeToMinutes(workStartTime) ?? 10 * 60;
  const endMins = parseTimeToMinutes(workEndTime) ?? 19 * 60;
  const scheduledMins = endMins > startMins ? endMins - startMins : 9 * 60;
  const scheduledHours = Number((scheduledMins / 60).toFixed(1));

  const inMins = parseTimeToMinutes(checkInTime);
  const outMins = parseTimeToMinutes(checkOutTime);

  if (inMins === null || outMins === null || outMins <= inMins) {
    return { scheduledHours, workingHours: 0, overtimeHours: 0 };
  }

  const workedMins = outMins - inMins;
  const workingHours = Number((workedMins / 60).toFixed(1));
  const overtimeMins = Math.max(0, workedMins - scheduledMins);
  const overtimeHours = Number((overtimeMins / 60).toFixed(1));

  return { scheduledHours, workingHours, overtimeHours };
}

/**
 * Formats an amount in Bangladeshi Taka (BDT / ৳), e.g., 25000 -> "৳ 25,000".
 */
export function formatBDT(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `৳ ${safe.toLocaleString('en-US')}`;
}

export interface PrintableAttendanceRow {
  sl: number;
  employeeId: string;
  employeeName: string;
  avatarUrl: string;
  role: string;
  department: string;
  status: AttendanceStatus;
  checkInDisplay: string;
  checkOutDisplay: string;
  remarks: string;
}

export interface PrintableAttendanceSummary {
  totalStaff: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  leaveCount: number;
  rows: PrintableAttendanceRow[];
}

/**
 * Builds deterministic rows and summary counts for the 1-page printable Daily Office Attendance Report.
 */
export function buildDailyReportData(
  employees: Employee[],
  dailyMap: Record<string, Partial<AttendanceRecord>>,
  workStartTime: string = '10:00',
  workEndTime: string = '19:00'
): PrintableAttendanceSummary {
  let presentCount = 0;
  let lateCount = 0;
  let absentCount = 0;
  let leaveCount = 0;

  const rows: PrintableAttendanceRow[] = employees.map((emp, idx) => {
    const rec = dailyMap[emp.id];
    const status: AttendanceStatus =
      rec?.status || (emp.status === 'On Leave' ? 'Leave' : 'Present');

    if (status === 'Present') presentCount += 1;
    else if (status === 'Late') lateCount += 1;
    else if (status === 'Absent') absentCount += 1;
    else if (status === 'Leave') leaveCount += 1;

    const isOff = status === 'Absent' || status === 'Leave';
    const rawIn = isOff ? undefined : rec?.checkInTime || workStartTime;
    const rawOut = isOff ? undefined : rec?.checkOutTime || workEndTime;

    const checkInDisplay = rawIn ? formatTime12Hour(rawIn) : '—';
    const checkOutDisplay = rawOut ? formatTime12Hour(rawOut) : '—';

    const noteParts: string[] = [];
    if (rec?.notes && rec.notes.trim()) {
      noteParts.push(rec.notes.trim());
    }
    if (!isOff && (rec?.overtimeHours ?? 0) > 0) {
      noteParts.push(`+${Number(rec?.overtimeHours).toFixed(1)}h OT`);
    }

    return {
      sl: idx + 1,
      employeeId: emp.id,
      employeeName: emp.name,
      avatarUrl: emp.avatarUrl || '',
      role: emp.role,
      department: emp.department,
      status,
      checkInDisplay,
      checkOutDisplay,
      remarks: noteParts.length > 0 ? noteParts.join(' • ') : '—',
    };
  });

  return {
    totalStaff: employees.length,
    presentCount,
    lateCount,
    absentCount,
    leaveCount,
    rows,
  };
}
