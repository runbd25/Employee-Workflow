import { AttendanceRecord, AttendanceStatus, Employee, OperatorEmployee, SelfEmployeeProfile } from '../types';
import { isValidLatLng, roundCoord } from './locationUtils';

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
 * Returns only employees eligible for Daily Attendance tracking (excludes 'Inactive' status).
 */
export function getDailyAttendanceEmployees<T extends Pick<Employee, 'status'>>(
  employees: T[]
): T[] {
  return employees.filter((emp) => emp.status !== 'Inactive');
}

/**
 * Strips all private HR fields (salary, NID, father/mother name, email, phone, address, hiredDate)
 * and excludes Inactive employees so the Attendance Operator UI receives zero confidential staff data.
 */
export function sanitizeEmployeesForOperator(employees: Employee[]): OperatorEmployee[] {
  return getDailyAttendanceEmployees(employees).map((emp) => ({
    id: emp.id,
    name: emp.name,
    role: emp.role,
    department: emp.department,
    status: emp.status,
    avatarUrl: emp.avatarUrl || '',
  }));
}

/**
 * Strips unrelated personal HR fields (NID, parents' names, email, address, hiredDate)
 * while retaining salary, phone (for MFS prefill / WhatsApp receipts), and status so the
 * Attendance Manager can manage salary installments inside the Attendance Portal.
 */
export function sanitizeEmployeesForSalary(employees: Employee[]): Employee[] {
  return employees.map((emp) => ({
    id: emp.id,
    name: emp.name,
    fatherName: '',
    motherName: '',
    nid: '',
    role: emp.role,
    department: emp.department,
    email: '',
    phone: emp.phone || '',
    hiredDate: '',
    salary: emp.salary,
    address: '',
    status: emp.status,
    avatarUrl: emp.avatarUrl || '',
    preferredPaymentMethod: emp.preferredPaymentMethod,
    bkashNumber: emp.bkashNumber || '',
    nagadNumber: emp.nagadNumber || '',
    rocketNumber: emp.rocketNumber || '',
    bankAccount: emp.bankAccount || '',
  }));
}

/**
 * Enforces read-only protection on already-saved attendance records for the Attendance Officer.
 * Allows:
 *  - New records for todayDate that do not exist yet in existingRecords.
 *  - One-way Punch Out completion when an existing Present/Late record has checkInTime and no checkOutTime
 *    (preserving original status, checkInTime, and notes while filling checkOutTime and hours).
 * Blocks any attempt to edit/overwrite already-saved statuses, check-in times, notes, or other dates.
 */
export function filterOperatorSubmittableRecords(
  incomingRecords: AttendanceRecord[],
  existingRecords: AttendanceRecord[],
  todayDate: string
): AttendanceRecord[] {
  const existingByEmpToday = new Map<string, AttendanceRecord>();
  existingRecords.forEach((rec) => {
    if (rec.date === todayDate) {
      existingByEmpToday.set(rec.employeeId, rec);
    }
  });

  const allowed: AttendanceRecord[] = [];
  incomingRecords.forEach((rec) => {
    if (rec.date !== todayDate) return;
    const saved = existingByEmpToday.get(rec.employeeId);
    if (!saved) {
      allowed.push(rec);
      return;
    }

    const canPunchOutOnly =
      (saved.status === 'Present' || saved.status === 'Late') &&
      parseTimeToMinutes(saved.checkInTime) !== null &&
      (!saved.checkOutTime || !saved.checkOutTime.trim()) &&
      parseTimeToMinutes(rec.checkOutTime) !== null;

    if (canPunchOutOnly) {
      allowed.push({
        ...saved,
        checkOutTime: rec.checkOutTime,
        workingHours: rec.workingHours ?? saved.workingHours ?? 0,
        overtimeHours: rec.overtimeHours ?? saved.overtimeHours ?? 0,
      });
    }
  });

  return allowed;
}

/**
 * Strips sensitive HR fields (salary, NID, father/mother name, address) so the
 * Employee Self Check-In Portal only receives safe personal profile fields.
 */
export function sanitizeSingleEmployeeForSelf(employee: Employee): SelfEmployeeProfile {
  return {
    id: employee.id,
    name: employee.name,
    role: employee.role,
    department: employee.department,
    status: employee.status,
    email: employee.email,
    phone: employee.phone,
    hiredDate: employee.hiredDate,
    avatarUrl: employee.avatarUrl || '',
  };
}

export function validateEmployeeSelfSubmission(
  incoming: AttendanceRecord,
  existingRecords: AttendanceRecord[],
  employeeId: string,
  todayDate: string
): AttendanceRecord | null {
  if (!employeeId || incoming.employeeId !== employeeId || incoming.date !== todayDate) {
    return null;
  }

  const saved = existingRecords.find(
    (r) => r.employeeId === employeeId && r.date === todayDate
  );

  if (!saved) {
    if (incoming.status === 'Leave') {
      return {
        id: `att-${employeeId}-${todayDate}`,
        employeeId,
        date: todayDate,
        status: 'Leave',
        checkInTime: undefined,
        checkOutTime: undefined,
        notes: (incoming.notes || '').trim(),
        workingHours: 0,
        overtimeHours: 0,
      };
    }

    if (incoming.status !== 'Present' && incoming.status !== 'Late') {
      return null;
    }

    if (parseTimeToMinutes(incoming.checkInTime) === null) {
      return null;
    }

    const hasValidLocation = isValidLatLng(incoming.checkInLat, incoming.checkInLng);
    return {
      id: `att-${employeeId}-${todayDate}`,
      employeeId,
      date: todayDate,
      status: incoming.status,
      checkInTime: incoming.checkInTime,
      checkOutTime: undefined,
      notes: (incoming.notes || '').trim(),
      workingHours: 0,
      overtimeHours: 0,
      ...(hasValidLocation
        ? {
            checkInLat: roundCoord(incoming.checkInLat!),
            checkInLng: roundCoord(incoming.checkInLng!),
            ...(typeof incoming.checkInAccuracy === 'number' &&
            Number.isFinite(incoming.checkInAccuracy) &&
            incoming.checkInAccuracy > 0
              ? { checkInAccuracy: Math.round(incoming.checkInAccuracy) }
              : {}),
            ...(incoming.checkInLocationAt
              ? { checkInLocationAt: incoming.checkInLocationAt }
              : {}),
            ...(incoming.checkInLocationLabel
              ? { checkInLocationLabel: incoming.checkInLocationLabel.trim() }
              : {}),
          }
        : {}),
    };
  }

  const canCheckOutOnly =
    (saved.status === 'Present' || saved.status === 'Late') &&
    parseTimeToMinutes(saved.checkInTime) !== null &&
    (!saved.checkOutTime || !saved.checkOutTime.trim()) &&
    parseTimeToMinutes(incoming.checkOutTime) !== null;

  if (!canCheckOutOnly) {
    return null;
  }

  return {
    ...saved,
    checkOutTime: incoming.checkOutTime,
    workingHours: incoming.workingHours ?? saved.workingHours ?? 0,
    overtimeHours: incoming.overtimeHours ?? saved.overtimeHours ?? 0,
  };
}

/**
 * Builds deterministic rows and summary counts for the 1-page printable Daily Office Attendance Report.
 */
export function buildDailyReportData<
  T extends Pick<Employee, 'id' | 'name' | 'avatarUrl' | 'role' | 'department' | 'status'>,
>(
  employees: T[],
  dailyMap: Record<string, Partial<AttendanceRecord>>,
  workStartTime: string = '10:00',
  workEndTime: string = '19:00'
): PrintableAttendanceSummary {
  const eligibleEmployees = getDailyAttendanceEmployees(employees);
  let presentCount = 0;
  let lateCount = 0;
  let absentCount = 0;
  let leaveCount = 0;

  const rows: PrintableAttendanceRow[] = eligibleEmployees.map((emp, idx) => {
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
    totalStaff: eligibleEmployees.length,
    presentCount,
    lateCount,
    absentCount,
    leaveCount,
    rows,
  };
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildEmployeesCsvContent(employees: Employee[]): string {
  const headers = [
    'ID',
    'Name',
    "Father's Name",
    "Mother's Name",
    'NID',
    'Role',
    'Department',
    'Email',
    'Phone',
    'Hired Date',
    'Monthly Salary (BDT)',
    'Status',
    'Preferred Payout Method',
    'bKash Number',
    'Nagad Number',
    'Rocket Number',
    'Bank Account',
  ];

  const rows = employees.map((e) => [
    e.id,
    escapeCsvCell(e.name),
    escapeCsvCell(e.fatherName || ''),
    escapeCsvCell(e.motherName || ''),
    escapeCsvCell(e.nid || ''),
    escapeCsvCell(e.role),
    escapeCsvCell(e.department),
    e.email,
    escapeCsvCell(e.phone),
    e.hiredDate,
    escapeCsvCell(formatBDT(e.salary)),
    e.status,
    escapeCsvCell(e.preferredPaymentMethod || ''),
    escapeCsvCell(e.bkashNumber || ''),
    escapeCsvCell(e.nagadNumber || ''),
    escapeCsvCell(e.rocketNumber || ''),
    escapeCsvCell(e.bankAccount || ''),
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export const QUICK_NOTE_PRESETS = [
  'Traffic',
  'Client Visit',
  'Sick Leave',
  'Personal Leave',
  'Half Day',
] as const;

export type AttendanceFilterStatus = 'All' | AttendanceStatus | 'Unmarked';

export interface AttendanceStatusCounts {
  total: number;
  present: number;
  late: number;
  absent: number;
  leave: number;
  unmarked: number;
}

export function getRowAttendanceStatus(
  dailyMap: Record<string, Partial<AttendanceRecord>>,
  employeeId: string
): AttendanceStatus | 'Unmarked' {
  return dailyMap[employeeId]?.status || 'Unmarked';
}

export function computeAttendanceStatusCounts<T extends Pick<Employee, 'id' | 'status'>>(
  employees: T[],
  dailyMap: Record<string, Partial<AttendanceRecord>>
): AttendanceStatusCounts {
  const eligibleEmployees = getDailyAttendanceEmployees(employees);
  let present = 0;
  let late = 0;
  let absent = 0;
  let leave = 0;
  let unmarked = 0;

  eligibleEmployees.forEach((emp) => {
    const status = getRowAttendanceStatus(dailyMap, emp.id);
    if (status === 'Present') present += 1;
    else if (status === 'Late') late += 1;
    else if (status === 'Absent') absent += 1;
    else if (status === 'Leave') leave += 1;
    else unmarked += 1;
  });

  return {
    total: eligibleEmployees.length,
    present,
    late,
    absent,
    leave,
    unmarked,
  };
}

export function filterAttendanceEmployees<
  T extends Pick<Employee, 'id' | 'name' | 'role' | 'department' | 'status'>,
>(
  employees: T[],
  dailyMap: Record<string, Partial<AttendanceRecord>>,
  filters: {
    searchQuery?: string;
    department?: string;
    status?: AttendanceFilterStatus;
  }
): T[] {
  const query = (filters.searchQuery || '').trim().toLowerCase();
  const department = filters.department || 'All';
  const statusFilter = filters.status || 'All';

  return getDailyAttendanceEmployees(employees).filter((emp) => {
    const matchesSearch =
      !query ||
      emp.name.toLowerCase().includes(query) ||
      emp.role.toLowerCase().includes(query) ||
      emp.department.toLowerCase().includes(query);

    const matchesDept = department === 'All' || emp.department === department;
    const rowStatus = getRowAttendanceStatus(dailyMap, emp.id);
    const matchesStatus = statusFilter === 'All' || rowStatus === statusFilter;

    return matchesSearch && matchesDept && matchesStatus;
  });
}

export function getActiveCheckOutCandidates<T extends Pick<Employee, 'id' | 'status'>>(
  employees: T[],
  dailyMap: Record<string, Partial<AttendanceRecord>>
): T[] {
  return getDailyAttendanceEmployees(employees).filter((emp) => {
    const rec = dailyMap[emp.id];
    if (!rec) return false;
    const isPresentOrLate = rec.status === 'Present' || rec.status === 'Late';
    const hasCheckIn = parseTimeToMinutes(rec.checkInTime) !== null;
    const missingCheckOut = !rec.checkOutTime || !rec.checkOutTime.trim();
    return isPresentOrLate && hasCheckIn && missingCheckOut;
  });
}

export type BulkAttendanceActionType =
  | 'present_shift'
  | 'present_now'
  | 'absent'
  | 'leave'
  | 'mark_unmarked_absent'
  | 'checkout_active';

export function buildBulkAttendanceUpdate<T extends Pick<Employee, 'id' | 'status'>>(params: {
  employees: T[];
  dailyMap: Record<string, Partial<AttendanceRecord>>;
  selectedIds: string[];
  action: BulkAttendanceActionType;
  selectedDate: string;
  workStartTime: string;
  workEndTime: string;
  lateGraceMinutes: number;
  nowTime: string;
}): {
  nextMap: Record<string, Partial<AttendanceRecord>>;
  affectedRecords: AttendanceRecord[];
} {
  const {
    employees,
    dailyMap,
    selectedIds,
    action,
    selectedDate,
    workStartTime,
    workEndTime,
    lateGraceMinutes,
    nowTime,
  } = params;

  const eligibleEmployees = getDailyAttendanceEmployees(employees);
  const selectedSet = new Set(selectedIds);
  const nextMap: Record<string, Partial<AttendanceRecord>> = { ...dailyMap };
  const affectedRecords: AttendanceRecord[] = [];
  const shiftMetrics = calculateShiftMetrics(workStartTime, workEndTime, workStartTime, workEndTime);

  const pushRecord = (empId: string, entry: Partial<AttendanceRecord>) => {
    nextMap[empId] = entry;
    const hasValidLocation = isValidLatLng(entry.checkInLat, entry.checkInLng);
    affectedRecords.push({
      id: `att-${empId}-${selectedDate}`,
      employeeId: empId,
      date: selectedDate,
      status: entry.status || 'Present',
      checkInTime: entry.checkInTime,
      checkOutTime: entry.checkOutTime,
      notes: entry.notes || '',
      workingHours: entry.workingHours ?? 0,
      overtimeHours: entry.overtimeHours ?? 0,
      ...(hasValidLocation
        ? {
            checkInLat: roundCoord(entry.checkInLat!),
            checkInLng: roundCoord(entry.checkInLng!),
            ...(typeof entry.checkInAccuracy === 'number' &&
            Number.isFinite(entry.checkInAccuracy) &&
            entry.checkInAccuracy > 0
              ? { checkInAccuracy: Math.round(entry.checkInAccuracy) }
              : {}),
            ...(entry.checkInLocationAt ? { checkInLocationAt: entry.checkInLocationAt } : {}),
            ...(entry.checkInLocationLabel
              ? { checkInLocationLabel: entry.checkInLocationLabel }
              : {}),
          }
        : {}),
    });
  };

  if (action === 'present_shift') {
    const status = evaluateCheckInStatus(workStartTime, workStartTime, lateGraceMinutes);
    eligibleEmployees.forEach((emp) => {
      if (!selectedSet.has(emp.id)) return;
      const existing = nextMap[emp.id] || {};
      pushRecord(emp.id, {
        ...existing,
        employeeId: emp.id,
        date: selectedDate,
        status,
        checkInTime: workStartTime,
        checkOutTime: workEndTime,
        notes: existing.notes || '',
        workingHours: shiftMetrics.workingHours,
        overtimeHours: shiftMetrics.overtimeHours,
      });
    });
  } else if (action === 'present_now') {
    const status = evaluateCheckInStatus(nowTime, workStartTime, lateGraceMinutes);
    eligibleEmployees.forEach((emp) => {
      if (!selectedSet.has(emp.id)) return;
      const existing = nextMap[emp.id] || {};
      pushRecord(emp.id, {
        ...existing,
        employeeId: emp.id,
        date: selectedDate,
        status,
        checkInTime: nowTime,
        checkOutTime: '',
        notes: existing.notes || '',
        workingHours: 0,
        overtimeHours: 0,
      });
    });
  } else if (action === 'absent' || action === 'leave') {
    const targetStatus: AttendanceStatus = action === 'absent' ? 'Absent' : 'Leave';
    eligibleEmployees.forEach((emp) => {
      if (!selectedSet.has(emp.id)) return;
      const existing = nextMap[emp.id] || {};
      pushRecord(emp.id, {
        ...existing,
        employeeId: emp.id,
        date: selectedDate,
        status: targetStatus,
        checkInTime: undefined,
        checkOutTime: undefined,
        notes: existing.notes || '',
        workingHours: 0,
        overtimeHours: 0,
      });
    });
  } else if (action === 'mark_unmarked_absent') {
    eligibleEmployees.forEach((emp) => {
      if (getRowAttendanceStatus(nextMap, emp.id) !== 'Unmarked') return;
      pushRecord(emp.id, {
        employeeId: emp.id,
        date: selectedDate,
        status: 'Absent',
        checkInTime: undefined,
        checkOutTime: undefined,
        notes: '',
        workingHours: 0,
        overtimeHours: 0,
      });
    });
  } else if (action === 'checkout_active') {
    const activeCandidates = getActiveCheckOutCandidates(eligibleEmployees, nextMap);
    activeCandidates.forEach((emp) => {
      const existing = nextMap[emp.id] || {};
      const checkIn = existing.checkInTime || workStartTime;
      const metrics = calculateShiftMetrics(checkIn, nowTime, workStartTime, workEndTime);
      const status =
        existing.status || evaluateCheckInStatus(checkIn, workStartTime, lateGraceMinutes);
      pushRecord(emp.id, {
        ...existing,
        employeeId: emp.id,
        date: selectedDate,
        status,
        checkInTime: checkIn,
        checkOutTime: nowTime,
        notes: existing.notes || '',
        workingHours: metrics.workingHours,
        overtimeHours: metrics.overtimeHours,
      });
    });
  }

  return { nextMap, affectedRecords };
}

export function applyQuickNotePreset(
  currentNote: string | undefined,
  preset: string
): string {
  const trimmed = (currentNote || '').trim();
  if (trimmed === preset) return '';
  return preset;
}

const RESERVED_SHEET_TABS = new Set(['employees', 'attendance']);

/**
 * Generates a deterministic, Google-Sheets-compliant tab name (<= 100 chars, no []:*?/\)
 * for an individual employee without colliding with main "Employees" or "Attendance" tabs.
 */
export function buildEmployeeSheetTabName(employeeName: string, employeeId?: string): string {
  const cleaned = (employeeName || '')
    .replace(/[[\]*?:/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const shortSuffix = employeeId
    ? employeeId.replace(/[[\]*?:/\\]/g, '').slice(-4).trim()
    : '';

  let base = cleaned || (shortSuffix ? `Employee ${shortSuffix}` : 'Employee');

  if (RESERVED_SHEET_TABS.has(base.toLowerCase())) {
    base = shortSuffix ? `${base} (${shortSuffix})` : `${base} Staff`;
  }

  if (base.length > 100) {
    base = base.slice(0, 100).trim();
  }

  return base;
}

export interface EmployeeAttendanceSheetRow {
  id: string;
  date: string;
  status: AttendanceStatus;
  checkInTime: string;
  checkOutTime: string;
  checkInDisplay: string;
  checkOutDisplay: string;
  workingHours: number;
  overtimeHours: number;
  notes: string;
}

export interface EmployeeAttendanceSheetSummary {
  employee: Employee;
  sheetTabName: string;
  totalLoggedDays: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  leaveCount: number;
  totalWorkingHours: number;
  totalOvertimeHours: number;
  attendanceRate: number;
  records: EmployeeAttendanceSheetRow[];
}

/**
 * Builds an organized individual attendance sheet summary & chronological log for one employee.
 */
export function buildEmployeeAttendanceSheet(
  employee: Employee,
  attendanceRecords: AttendanceRecord[],
  workStartTime: string = '10:00',
  workEndTime: string = '19:00',
  sortOrder: 'desc' | 'asc' = 'desc'
): EmployeeAttendanceSheetSummary {
  const filtered = attendanceRecords
    .filter((r) => r.employeeId === employee.id)
    .slice()
    .sort((a, b) =>
      sortOrder === 'asc'
        ? a.date.localeCompare(b.date)
        : b.date.localeCompare(a.date)
    );

  let presentCount = 0;
  let lateCount = 0;
  let absentCount = 0;
  let leaveCount = 0;
  let workingHoursSum = 0;
  let overtimeHoursSum = 0;

  const rows: EmployeeAttendanceSheetRow[] = filtered.map((rec) => {
    if (rec.status === 'Present') presentCount += 1;
    else if (rec.status === 'Late') lateCount += 1;
    else if (rec.status === 'Absent') absentCount += 1;
    else if (rec.status === 'Leave') leaveCount += 1;

    const isOff = rec.status === 'Absent' || rec.status === 'Leave';
    const checkInTime = isOff ? '' : rec.checkInTime || '';
    const checkOutTime = isOff ? '' : rec.checkOutTime || '';

    const hasBothTimes =
      !isOff &&
      parseTimeToMinutes(checkInTime) !== null &&
      parseTimeToMinutes(checkOutTime) !== null;

    const computed = hasBothTimes
      ? calculateShiftMetrics(checkInTime, checkOutTime, workStartTime, workEndTime)
      : { workingHours: 0, overtimeHours: 0 };

    const workingHours = isOff
      ? 0
      : rec.workingHours !== undefined && rec.workingHours > 0
        ? Number(rec.workingHours)
        : computed.workingHours;

    const overtimeHours = isOff
      ? 0
      : rec.overtimeHours !== undefined && rec.overtimeHours > 0
        ? Number(rec.overtimeHours)
        : computed.overtimeHours;

    workingHoursSum += workingHours;
    overtimeHoursSum += overtimeHours;

    return {
      id: rec.id,
      date: rec.date,
      status: rec.status,
      checkInTime,
      checkOutTime,
      checkInDisplay: checkInTime ? formatTime12Hour(checkInTime) : '—',
      checkOutDisplay: checkOutTime ? formatTime12Hour(checkOutTime) : '—',
      workingHours: Number(workingHours.toFixed(1)),
      overtimeHours: Number(overtimeHours.toFixed(1)),
      notes: rec.notes || '',
    };
  });

  const totalLoggedDays = rows.length;
  const attendedDays = presentCount + lateCount;
  const attendanceRate =
    totalLoggedDays > 0 ? Number(((attendedDays / totalLoggedDays) * 100).toFixed(1)) : 0;

  return {
    employee,
    sheetTabName: buildEmployeeSheetTabName(employee.name, employee.id),
    totalLoggedDays,
    presentCount,
    lateCount,
    absentCount,
    leaveCount,
    totalWorkingHours: Number(workingHoursSum.toFixed(1)),
    totalOvertimeHours: Number(overtimeHoursSum.toFixed(1)),
    attendanceRate,
    records: rows,
  };
}

/**
 * Generates an organized CSV document for a single employee's individual attendance sheet.
 */
export function buildSingleEmployeeSheetCsvContent(sheet: EmployeeAttendanceSheetSummary): string {
  const { employee } = sheet;
  const lines: string[] = [
    ['Employee Attendance Sheet', escapeCsvCell(employee.name)].join(','),
    [
      'Employee ID',
      escapeCsvCell(employee.id),
      'Department',
      escapeCsvCell(employee.department),
      'Role',
      escapeCsvCell(employee.role),
    ].join(','),
    [
      'Phone',
      escapeCsvCell(employee.phone || ''),
      'Email',
      escapeCsvCell(employee.email || ''),
      'Sheet Tab',
      escapeCsvCell(sheet.sheetTabName),
    ].join(','),
    '',
    [
      'Total Days',
      'Present',
      'Late',
      'Absent',
      'On Leave',
      'Attendance Rate (%)',
      'Total Working Hours',
      'Total Overtime Hours',
    ].join(','),
    [
      sheet.totalLoggedDays,
      sheet.presentCount,
      sheet.lateCount,
      sheet.absentCount,
      sheet.leaveCount,
      `${sheet.attendanceRate}%`,
      sheet.totalWorkingHours.toFixed(1),
      sheet.totalOvertimeHours.toFixed(1),
    ].join(','),
    '',
    ['Date', 'Status', 'Check In', 'Check Out', 'Working Hours', 'Overtime Hours', 'Notes'].join(','),
    ...sheet.records.map((row) =>
      [
        row.date,
        row.status,
        escapeCsvCell(row.checkInDisplay),
        escapeCsvCell(row.checkOutDisplay),
        row.workingHours.toFixed(1),
        row.overtimeHours.toFixed(1),
        escapeCsvCell(row.notes),
      ].join(',')
    ),
  ];

  return lines.join('\n');
}

