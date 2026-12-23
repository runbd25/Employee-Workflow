import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseTimeToMinutes,
  formatTime12Hour,
  evaluateCheckInStatus,
  calculateShiftMetrics,
  formatBDT,
  buildDailyReportData,
  buildEmployeesCsvContent,
  QUICK_NOTE_PRESETS,
  getRowAttendanceStatus,
  computeAttendanceStatusCounts,
  filterAttendanceEmployees,
  getActiveCheckOutCandidates,
  buildBulkAttendanceUpdate,
  applyQuickNotePreset,
  buildEmployeeSheetTabName,
  buildEmployeeAttendanceSheet,
  buildSingleEmployeeSheetCsvContent,
  getDailyAttendanceEmployees,
  sanitizeEmployeesForOperator,
  sanitizeEmployeesForSalary,
  filterOperatorSubmittableRecords,
  sanitizeSingleEmployeeForSelf,
  validateEmployeeSelfSubmission,
} from './attendanceUtils';
import { AttendanceRecord, Employee } from '../types';

test('parseTimeToMinutes validates 24-hour HH:mm strings', () => {
  assert.equal(parseTimeToMinutes('10:00'), 600);
  assert.equal(parseTimeToMinutes('19:00'), 1140);
  assert.equal(parseTimeToMinutes('09:45'), 585);
  assert.equal(parseTimeToMinutes('25:00'), null);
  assert.equal(parseTimeToMinutes(''), null);
});

test('formatTime12Hour formats 10:00 and 19:00 cleanly', () => {
  assert.equal(formatTime12Hour('10:00'), '10:00 AM');
  assert.equal(formatTime12Hour('19:00'), '7:00 PM');
  assert.equal(formatTime12Hour('12:30'), '12:30 PM');
  assert.equal(formatTime12Hour('00:15'), '12:15 AM');
});

test('evaluateCheckInStatus detects Late after 10:00 AM and respects grace period', () => {
  assert.equal(evaluateCheckInStatus('09:50', '10:00', 0), 'Present');
  assert.equal(evaluateCheckInStatus('10:00', '10:00', 0), 'Present');
  assert.equal(evaluateCheckInStatus('10:01', '10:00', 0), 'Late');
  assert.equal(evaluateCheckInStatus('10:15', '10:00', 0), 'Late');

  // With 15 minute grace period (cutoff 10:15)
  assert.equal(evaluateCheckInStatus('10:15', '10:00', 15), 'Present');
  assert.equal(evaluateCheckInStatus('10:16', '10:00', 15), 'Late');
});

test('calculateShiftMetrics computes 9-hour shift and overtime correctly', () => {
  // Exact 10:00 AM - 7:00 PM shift = 9.0 hrs, 0 overtime
  assert.deepEqual(calculateShiftMetrics('10:00', '19:00', '10:00', '19:00'), {
    scheduledHours: 9.0,
    workingHours: 9.0,
    overtimeHours: 0,
  });

  // 10:00 AM - 8:30 PM = 10.5 hrs, 1.5 hrs overtime
  assert.deepEqual(calculateShiftMetrics('10:00', '20:30', '10:00', '19:00'), {
    scheduledHours: 9.0,
    workingHours: 10.5,
    overtimeHours: 1.5,
  });

  // Late check-in 10:30 AM - 7:00 PM = 8.5 hrs, 0 overtime
  assert.deepEqual(calculateShiftMetrics('10:30', '19:00', '10:00', '19:00'), {
    scheduledHours: 9.0,
    workingHours: 8.5,
    overtimeHours: 0,
  });
});

test('formatBDT formats Bangladeshi Taka with ৳ symbol', () => {
  assert.equal(formatBDT(25000), '৳ 25,000');
  assert.equal(formatBDT(0), '৳ 0');
  assert.equal(formatBDT(125500), '৳ 125,500');
});

test('buildDailyReportData generates accurate SL rows, status counts, and 12h times', () => {
  const mockEmployees: Employee[] = [
    {
      id: 'e1',
      name: 'Ayesha Rahman',
      role: 'Senior Engineer',
      department: 'Engineering',
      hiredDate: '2024-01-10',
      email: 'ayesha@runbd.com',
      phone: '+8801700000001',
      salary: 65000,
      address: 'Dhaka',
      status: 'Active',
      avatarUrl: '',
    },
    {
      id: 'e2',
      name: 'Tariq Hasan',
      role: 'Operations Lead',
      department: 'Operations',
      hiredDate: '2024-03-15',
      email: 'tariq@runbd.com',
      phone: '+8801700000002',
      salary: 45000,
      address: 'Dhaka',
      status: 'Active',
      avatarUrl: '',
    },
    {
      id: 'e3',
      name: 'Nadia Islam',
      role: 'HR Officer',
      department: 'HR',
      hiredDate: '2024-06-01',
      email: 'nadia@runbd.com',
      phone: '+8801700000003',
      salary: 35000,
      address: 'Dhaka',
      status: 'Active',
      avatarUrl: '',
    },
    {
      id: 'e4',
      name: 'Kamrul Mia',
      role: 'Support Specialist',
      department: 'Support',
      hiredDate: '2024-08-12',
      email: 'kamrul@runbd.com',
      phone: '+8801700000004',
      salary: 28000,
      address: 'Dhaka',
      status: 'On Leave',
      avatarUrl: '',
    },
  ];

  const report = buildDailyReportData(mockEmployees, {
    e1: { status: 'Present', checkInTime: '09:52', checkOutTime: '19:30', overtimeHours: 0.5, notes: 'On time' },
    e2: { status: 'Late', checkInTime: '10:22', checkOutTime: '19:00', notes: 'Traffic delay' },
    e3: { status: 'Absent', notes: 'Unreachable' },
  });

  assert.equal(report.totalStaff, 4);
  assert.equal(report.presentCount, 1);
  assert.equal(report.lateCount, 1);
  assert.equal(report.absentCount, 1);
  assert.equal(report.leaveCount, 1);
  assert.equal(report.rows.length, 4);

  assert.equal(report.rows[0].sl, 1);
  assert.equal(report.rows[0].checkInDisplay, '9:52 AM');
  assert.equal(report.rows[0].checkOutDisplay, '7:30 PM');
  assert.equal(report.rows[0].remarks, 'On time • +0.5h OT');

  assert.equal(report.rows[1].status, 'Late');
  assert.equal(report.rows[1].checkInDisplay, '10:22 AM');

  assert.equal(report.rows[2].status, 'Absent');
  assert.equal(report.rows[2].checkInDisplay, '—');
  assert.equal(report.rows[2].checkOutDisplay, '—');

  assert.equal(report.rows[3].status, 'Leave');
  assert.equal(report.rows[3].checkInDisplay, '—');
});

test('buildEmployeesCsvContent includes Father Name, Mother Name, and NID columns', () => {
  const csv = buildEmployeesCsvContent([
    {
      id: 'e1',
      name: 'Ayesha Rahman',
      fatherName: 'Md. Abdur Rahman',
      motherName: 'Mrs. Fatema Begum',
      nid: '1234567890',
      role: 'Senior Engineer',
      department: 'Engineering',
      hiredDate: '2024-01-10',
      email: 'ayesha@runbd.com',
      phone: '+8801700000001',
      salary: 65000,
      address: 'Dhaka',
      status: 'Active',
      avatarUrl: '',
    },
  ]);

  const lines = csv.split('\n');
  assert.equal(
    lines[0],
    "ID,Name,Father's Name,Mother's Name,NID,Role,Department,Email,Phone,Hired Date,Monthly Salary (BDT),Status,Preferred Payout Method,bKash Number,Nagad Number,Rocket Number,Bank Account"
  );
  assert.ok(lines[1].includes('"Md. Abdur Rahman"'));
  assert.ok(lines[1].includes('"Mrs. Fatema Begum"'));
  assert.ok(lines[1].includes('"1234567890"'));
});

const sampleTeam: Employee[] = [
  {
    id: 'emp-1',
    name: 'Ayesha Rahman',
    role: 'Senior Engineer',
    department: 'Engineering',
    hiredDate: '2024-01-10',
    email: 'ayesha@runbd.com',
    phone: '+8801700000001',
    salary: 65000,
    address: 'Dhaka',
    status: 'Active',
    avatarUrl: '',
  },
  {
    id: 'emp-2',
    name: 'Tariq Hasan',
    role: 'Operations Lead',
    department: 'Operations',
    hiredDate: '2024-03-15',
    email: 'tariq@runbd.com',
    phone: '+8801700000002',
    salary: 45000,
    address: 'Dhaka',
    status: 'Active',
    avatarUrl: '',
  },
  {
    id: 'emp-3',
    name: 'Nadia Islam',
    role: 'HR Officer',
    department: 'HR',
    hiredDate: '2024-06-01',
    email: 'nadia@runbd.com',
    phone: '+8801700000003',
    salary: 35000,
    address: 'Dhaka',
    status: 'Active',
    avatarUrl: '',
  },
  {
    id: 'emp-4',
    name: 'Kamrul Mia',
    role: 'QA Analyst',
    department: 'Engineering',
    hiredDate: '2024-08-12',
    email: 'kamrul@runbd.com',
    phone: '+8801700000004',
    salary: 32000,
    address: 'Dhaka',
    status: 'Active',
    avatarUrl: '',
  },
];

test('computeAttendanceStatusCounts and filterAttendanceEmployees handle all statuses including Unmarked', () => {
  const dailyMap = {
    'emp-1': { status: 'Present' as const, checkInTime: '09:55' },
    'emp-2': { status: 'Late' as const, checkInTime: '10:20', checkOutTime: '19:00' },
    'emp-3': { status: 'Leave' as const },
  };

  assert.equal(getRowAttendanceStatus(dailyMap, 'emp-4'), 'Unmarked');
  assert.deepEqual(computeAttendanceStatusCounts(sampleTeam, dailyMap), {
    total: 4,
    present: 1,
    late: 1,
    absent: 0,
    leave: 1,
    unmarked: 1,
  });

  assert.deepEqual(
    filterAttendanceEmployees(sampleTeam, dailyMap, { status: 'Unmarked' }).map((e) => e.id),
    ['emp-4']
  );
  assert.deepEqual(
    filterAttendanceEmployees(sampleTeam, dailyMap, { status: 'Leave' }).map((e) => e.id),
    ['emp-3']
  );
  assert.deepEqual(
    filterAttendanceEmployees(sampleTeam, dailyMap, {
      department: 'Engineering',
      searchQuery: 'qa',
    }).map((e) => e.id),
    ['emp-4']
  );
});

test('getActiveCheckOutCandidates finds only Present or Late staff with check-in and empty check-out', () => {
  const dailyMap = {
    'emp-1': { status: 'Present' as const, checkInTime: '09:55', checkOutTime: '' },
    'emp-2': { status: 'Late' as const, checkInTime: '10:15', checkOutTime: '19:00' },
    'emp-3': { status: 'Absent' as const },
    'emp-4': { status: 'Late' as const, checkInTime: '10:30' },
  };

  assert.deepEqual(
    getActiveCheckOutCandidates(sampleTeam, dailyMap).map((e) => e.id),
    ['emp-1', 'emp-4']
  );
});

test('buildBulkAttendanceUpdate handles shift mark, present now, leave/absent, unmarked absent, and bulk checkout', () => {
  const baseMap = {
    'emp-1': { status: 'Present' as const, checkInTime: '10:00', checkOutTime: '' },
    'emp-2': { status: 'Late' as const, checkInTime: '10:30', checkOutTime: '', notes: 'Traffic' },
  };

  const presentShift = buildBulkAttendanceUpdate({
    employees: sampleTeam,
    dailyMap: baseMap,
    selectedIds: ['emp-3'],
    action: 'present_shift',
    selectedDate: '2026-11-30',
    workStartTime: '10:00',
    workEndTime: '19:00',
    lateGraceMinutes: 0,
    nowTime: '11:05',
  });
  assert.equal(presentShift.affectedRecords.length, 1);
  assert.equal(presentShift.nextMap['emp-3'].status, 'Present');
  assert.equal(presentShift.nextMap['emp-3'].checkInTime, '10:00');
  assert.equal(presentShift.nextMap['emp-3'].checkOutTime, '19:00');
  assert.equal(presentShift.nextMap['emp-3'].workingHours, 9);

  const presentNow = buildBulkAttendanceUpdate({
    employees: sampleTeam,
    dailyMap: baseMap,
    selectedIds: ['emp-4'],
    action: 'present_now',
    selectedDate: '2026-11-30',
    workStartTime: '10:00',
    workEndTime: '19:00',
    lateGraceMinutes: 0,
    nowTime: '10:25',
  });
  assert.equal(presentNow.nextMap['emp-4'].status, 'Late');
  assert.equal(presentNow.nextMap['emp-4'].checkInTime, '10:25');
  assert.equal(presentNow.nextMap['emp-4'].checkOutTime, '');

  const leaveAction = buildBulkAttendanceUpdate({
    employees: sampleTeam,
    dailyMap: baseMap,
    selectedIds: ['emp-3'],
    action: 'leave',
    selectedDate: '2026-11-30',
    workStartTime: '10:00',
    workEndTime: '19:00',
    lateGraceMinutes: 0,
    nowTime: '18:00',
  });
  assert.equal(leaveAction.nextMap['emp-3'].status, 'Leave');
  assert.equal(leaveAction.nextMap['emp-3'].checkInTime, undefined);

  const markUnmarkedAbsent = buildBulkAttendanceUpdate({
    employees: sampleTeam,
    dailyMap: baseMap,
    selectedIds: [],
    action: 'mark_unmarked_absent',
    selectedDate: '2026-11-30',
    workStartTime: '10:00',
    workEndTime: '19:00',
    lateGraceMinutes: 0,
    nowTime: '18:00',
  });
  assert.deepEqual(
    markUnmarkedAbsent.affectedRecords.map((r) => r.employeeId),
    ['emp-3', 'emp-4']
  );
  assert.equal(markUnmarkedAbsent.nextMap['emp-3'].status, 'Absent');
  assert.equal(markUnmarkedAbsent.nextMap['emp-1'].status, 'Present');

  const bulkCheckOut = buildBulkAttendanceUpdate({
    employees: sampleTeam,
    dailyMap: baseMap,
    selectedIds: [],
    action: 'checkout_active',
    selectedDate: '2026-11-30',
    workStartTime: '10:00',
    workEndTime: '19:00',
    lateGraceMinutes: 0,
    nowTime: '20:00',
  });
  assert.equal(bulkCheckOut.affectedRecords.length, 2);
  assert.equal(bulkCheckOut.nextMap['emp-1'].checkOutTime, '20:00');
  assert.equal(bulkCheckOut.nextMap['emp-1'].workingHours, 10);
  assert.equal(bulkCheckOut.nextMap['emp-1'].overtimeHours, 1);
  assert.equal(bulkCheckOut.nextMap['emp-2'].notes, 'Traffic');
});

test('applyQuickNotePreset toggles preset chip text cleanly', () => {
  assert.ok(QUICK_NOTE_PRESETS.includes('Traffic'));
  assert.equal(applyQuickNotePreset('', 'Traffic'), 'Traffic');
  assert.equal(applyQuickNotePreset('Traffic', 'Traffic'), '');
  assert.equal(applyQuickNotePreset('Traffic', 'Client Visit'), 'Client Visit');
});

test('buildEmployeeSheetTabName strips forbidden Google Sheets characters and avoids reserved tab collisions', () => {
  assert.equal(buildEmployeeSheetTabName('Nadia / Rahman: [QA]?*\\'), 'Nadia Rahman QA');
  assert.equal(buildEmployeeSheetTabName('Attendance', 'emp-9912'), 'Attendance (9912)');
  assert.equal(buildEmployeeSheetTabName('Employees', 'emp-4455'), 'Employees (4455)');
  assert.equal(buildEmployeeSheetTabName('   ', 'emp-7788'), 'Employee 7788');
  const longName = 'A'.repeat(120);
  assert.equal(buildEmployeeSheetTabName(longName).length, 100);
});

test('buildEmployeeAttendanceSheet and buildSingleEmployeeSheetCsvContent compute accurate individual totals and CSV', () => {
  const emp = sampleTeam[0];
  const records: AttendanceRecord[] = [
    {
      id: 'att-emp-1-2026-12-01',
      employeeId: 'emp-1',
      date: '2026-12-01',
      status: 'Present',
      checkInTime: '09:55',
      checkOutTime: '19:30',
      workingHours: 9.6,
      overtimeHours: 0.5,
      notes: 'On time',
    },
    {
      id: 'att-emp-1-2026-12-02',
      employeeId: 'emp-1',
      date: '2026-12-02',
      status: 'Late',
      checkInTime: '10:30',
      checkOutTime: '19:00',
      workingHours: 8.5,
      overtimeHours: 0,
      notes: 'Traffic',
    },
    {
      id: 'att-emp-1-2026-12-03',
      employeeId: 'emp-1',
      date: '2026-12-03',
      status: 'Absent',
      workingHours: 0,
      overtimeHours: 0,
      notes: 'Sick',
    },
    {
      id: 'att-emp-2-2026-12-01',
      employeeId: 'emp-2',
      date: '2026-12-01',
      status: 'Present',
      checkInTime: '10:00',
      checkOutTime: '19:00',
      workingHours: 9.0,
      overtimeHours: 0,
    },
  ];

  const sheet = buildEmployeeAttendanceSheet(emp, records, '10:00', '19:00', 'desc');
  assert.equal(sheet.sheetTabName, 'Ayesha Rahman');
  assert.equal(sheet.totalLoggedDays, 3);
  assert.equal(sheet.presentCount, 1);
  assert.equal(sheet.lateCount, 1);
  assert.equal(sheet.absentCount, 1);
  assert.equal(sheet.leaveCount, 0);
  assert.equal(sheet.totalWorkingHours, 18.1);
  assert.equal(sheet.totalOvertimeHours, 0.5);
  assert.equal(sheet.attendanceRate, 66.7);
  assert.deepEqual(
    sheet.records.map((r) => r.date),
    ['2026-12-03', '2026-12-02', '2026-12-01']
  );

  const csv = buildSingleEmployeeSheetCsvContent(sheet);
  assert.ok(csv.includes('Employee Attendance Sheet,"Ayesha Rahman"'));
  assert.ok(csv.includes('3,1,1,1,0,66.7%,18.1,0.5'));
  assert.ok(csv.includes('2026-12-01,Present,"9:55 AM","7:30 PM",9.6,0.5,"On time"'));
});

test('Inactive employees are excluded from daily attendance lists, counts, bulk actions, and reports', () => {
  const mixedTeam: Employee[] = [
    ...sampleTeam.slice(0, 2),
    {
      ...sampleTeam[2],
      status: 'Inactive',
    },
    {
      ...sampleTeam[3],
      status: 'On Leave',
    },
  ];

  const eligible = getDailyAttendanceEmployees(mixedTeam);
  assert.deepEqual(
    eligible.map((e) => e.id),
    ['emp-1', 'emp-2', 'emp-4']
  );

  const dailyMap = {
    'emp-1': { status: 'Present' as const, checkInTime: '09:50', checkOutTime: '' },
    'emp-3': { status: 'Present' as const, checkInTime: '09:50', checkOutTime: '' },
  };

  const counts = computeAttendanceStatusCounts(mixedTeam, dailyMap);
  assert.equal(counts.total, 3);
  assert.equal(counts.present, 1);
  assert.equal(counts.unmarked, 2);

  const filtered = filterAttendanceEmployees(mixedTeam, dailyMap, { status: 'All' });
  assert.deepEqual(
    filtered.map((e) => e.id),
    ['emp-1', 'emp-2', 'emp-4']
  );

  const checkOutCandidates = getActiveCheckOutCandidates(mixedTeam, dailyMap);
  assert.deepEqual(
    checkOutCandidates.map((e) => e.id),
    ['emp-1']
  );

  const bulkAbsent = buildBulkAttendanceUpdate({
    employees: mixedTeam,
    dailyMap,
    selectedIds: [],
    action: 'mark_unmarked_absent',
    selectedDate: '2026-12-12',
    workStartTime: '10:00',
    workEndTime: '19:00',
    lateGraceMinutes: 0,
    nowTime: '18:00',
  });
  assert.deepEqual(
    bulkAbsent.affectedRecords.map((r) => r.employeeId),
    ['emp-2', 'emp-4']
  );

  const report = buildDailyReportData(mixedTeam, dailyMap, '10:00', '19:00');
  assert.equal(report.totalStaff, 3);
  assert.equal(
    report.rows.some((r) => r.employeeId === 'emp-3'),
    false
  );
});

test('sanitizeEmployeesForOperator removes private HR fields and excludes Inactive employees', () => {
  const sensitiveTeam: Employee[] = [
    {
      id: 'emp-1',
      name: 'Ayesha Rahman',
      fatherName: 'Md. Rahman',
      motherName: 'Begum Rahman',
      nid: '1999123456789',
      role: 'Senior Engineer',
      department: 'Engineering',
      email: 'ayesha@runbd.com',
      phone: '+8801700000001',
      hiredDate: '2024-01-10',
      salary: 65000,
      address: 'Dhaka',
      status: 'Active',
      avatarUrl: '',
      preferredPaymentMethod: 'bKash',
      bkashNumber: '01700000001',
      nagadNumber: '01900000001',
    },
    {
      id: 'emp-2',
      name: 'Farhan',
      role: 'Data Collect',
      department: 'Data Collect',
      email: 'farhan@runbd.com',
      phone: '+8801600000002',
      hiredDate: '2025-01-01',
      salary: 7000,
      address: 'Dhaka',
      status: 'Inactive',
      avatarUrl: '',
    },
  ];

  const sanitized = sanitizeEmployeesForOperator(sensitiveTeam);
  assert.equal(sanitized.length, 1);
  assert.deepEqual(sanitized[0], {
    id: 'emp-1',
    name: 'Ayesha Rahman',
    role: 'Senior Engineer',
    department: 'Engineering',
    status: 'Active',
    avatarUrl: '',
  });

  const record = sanitized[0] as unknown as Record<string, unknown>;
  for (const forbidden of [
    'salary',
    'nid',
    'fatherName',
    'motherName',
    'email',
    'phone',
    'address',
    'hiredDate',
    'preferredPaymentMethod',
    'bkashNumber',
    'nagadNumber',
    'rocketNumber',
    'bankAccount',
  ]) {
    assert.equal(forbidden in record, false, `Expected ${forbidden} to be stripped`);
  }

  // Operator sanitized roster builds Daily Report data cleanly without PII
  const opReport = buildDailyReportData(sanitized, {
    'emp-1': { status: 'Present', checkInTime: '09:58', checkOutTime: '19:00' },
  });
  assert.equal(opReport.totalStaff, 1);
  assert.equal(opReport.presentCount, 1);
  assert.equal(opReport.rows[0].employeeName, 'Ayesha Rahman');

  // Salary-scoped sanitizer keeps payout fields while clearing unrelated HR PII
  const salarySanitized = sanitizeEmployeesForSalary(sensitiveTeam);
  assert.equal(salarySanitized.length, 2);
  assert.equal(salarySanitized[0].salary, 65000);
  assert.equal(salarySanitized[0].phone, '+8801700000001');
  assert.equal(salarySanitized[0].preferredPaymentMethod, 'bKash');
  assert.equal(salarySanitized[0].bkashNumber, '01700000001');
  assert.equal(salarySanitized[0].nagadNumber, '01900000001');
  assert.equal(salarySanitized[0].nid, '');
  assert.equal(salarySanitized[0].fatherName, '');
  assert.equal(salarySanitized[0].motherName, '');
  assert.equal(salarySanitized[0].email, '');
  assert.equal(salarySanitized[0].address, '');
  assert.equal(salarySanitized[0].hiredDate, '');
});

test('filterOperatorSubmittableRecords blocks edits to saved records while allowing new entries and open punch-out', () => {
  const today = '2026-12-13';
  const existing: AttendanceRecord[] = [
    {
      id: 'att-emp-1-2026-12-13',
      employeeId: 'emp-1',
      date: today,
      status: 'Present',
      checkInTime: '09:55',
      checkOutTime: '19:00',
      notes: 'Original note',
      workingHours: 9.1,
      overtimeHours: 0,
    },
    {
      id: 'att-emp-2-2026-12-13',
      employeeId: 'emp-2',
      date: today,
      status: 'Late',
      checkInTime: '10:20',
      notes: 'Traffic',
      workingHours: 0,
      overtimeHours: 0,
    },
  ];

  const filtered = filterOperatorSubmittableRecords(
    [
      // Attempt to overwrite emp-1 (already completed) -> MUST BE BLOCKED
      {
        id: 'att-emp-1-2026-12-13',
        employeeId: 'emp-1',
        date: today,
        status: 'Absent',
        notes: 'Tampered',
      },
      // Punch out emp-2 (had checkInTime, missing checkOutTime) -> preserves status/checkIn/notes!
      {
        id: 'att-emp-2-2026-12-13',
        employeeId: 'emp-2',
        date: today,
        status: 'Present',
        checkInTime: '09:00',
        checkOutTime: '19:15',
        notes: 'Overwritten note',
        workingHours: 8.9,
        overtimeHours: 0,
      },
      // Brand new entry for emp-3 -> ALLOWED
      {
        id: 'att-emp-3-2026-12-13',
        employeeId: 'emp-3',
        date: today,
        status: 'Present',
        checkInTime: '10:00',
        checkOutTime: '19:00',
        workingHours: 9.0,
        overtimeHours: 0,
      },
      // Past date entry -> BLOCKED
      {
        id: 'att-emp-4-2026-12-12',
        employeeId: 'emp-4',
        date: '2026-12-12',
        status: 'Present',
      },
    ],
    existing,
    today
  );

  assert.equal(filtered.length, 2);
  assert.equal(filtered[0].employeeId, 'emp-2');
  assert.equal(filtered[0].status, 'Late');
  assert.equal(filtered[0].checkInTime, '10:20');
  assert.equal(filtered[0].checkOutTime, '19:15');
  assert.equal(filtered[0].notes, 'Traffic');

  assert.equal(filtered[1].employeeId, 'emp-3');
  assert.equal(filtered[1].status, 'Present');
});

test('sanitizeSingleEmployeeForSelf strips private HR fields and validateEmployeeSelfSubmission enforces one-way check-in/out', () => {
  const emp: Employee = {
    id: 'emp-1',
    name: 'Ayesha Rahman',
    fatherName: 'Md. Rahman',
    motherName: 'Begum Rahman',
    nid: '1999123456789',
    role: 'Senior Engineer',
    department: 'Engineering',
    email: 'ayesha@runbd.com',
    phone: '+8801700000001',
    hiredDate: '2024-01-10',
    salary: 65000,
    address: 'Dhaka',
    status: 'Active',
    avatarUrl: '',
  };

  const safeProfile = sanitizeSingleEmployeeForSelf(emp) as unknown as Record<string, unknown>;
  for (const forbidden of ['salary', 'nid', 'fatherName', 'motherName', 'address']) {
    assert.equal(forbidden in safeProfile, false, `Expected ${forbidden} to be stripped`);
  }
  assert.equal(safeProfile.name, 'Ayesha Rahman');
  assert.equal(safeProfile.email, 'ayesha@runbd.com');

  const today = '2026-12-13';
  // Blocks submitting for a different employeeId or different date
  assert.equal(
    validateEmployeeSelfSubmission(
      { id: 'att-emp-2', employeeId: 'emp-2', date: today, status: 'Present', checkInTime: '09:55' },
      [],
      'emp-1',
      today
    ),
    null
  );
  assert.equal(
    validateEmployeeSelfSubmission(
      { id: 'att-emp-1', employeeId: 'emp-1', date: '2026-12-12', status: 'Present', checkInTime: '09:55' },
      [],
      'emp-1',
      today
    ),
    null
  );

  // Allows initial Present check-in
  const checkIn = validateEmployeeSelfSubmission(
    { id: 'att-emp-1', employeeId: 'emp-1', date: today, status: 'Present', checkInTime: '09:55', notes: 'On time' },
    [],
    'emp-1',
    today
  );
  assert.ok(checkIn);
  assert.equal(checkIn.status, 'Present');
  assert.equal(checkIn.checkInTime, '09:55');

  // Blocks tampering with status/checkIn after check-in, while allowing Punch Out
  const punchOut = validateEmployeeSelfSubmission(
    {
      id: 'att-emp-1',
      employeeId: 'emp-1',
      date: today,
      status: 'Absent',
      checkInTime: '08:00',
      checkOutTime: '19:10',
      workingHours: 9.3,
      overtimeHours: 0.3,
    },
    [checkIn],
    'emp-1',
    today
  );
  assert.ok(punchOut);
  assert.equal(punchOut.status, 'Present');
  assert.equal(punchOut.checkInTime, '09:55');
  assert.equal(punchOut.checkOutTime, '19:10');

  // Blocks second modification once check-out is already recorded
  assert.equal(
    validateEmployeeSelfSubmission(
      { id: 'att-emp-1', employeeId: 'emp-1', date: today, status: 'Present', checkOutTime: '20:00' },
      [punchOut],
      'emp-1',
      today
    ),
    null
  );

  // Preserves valid live GPS coordinates on self check-in and carries them forward on punch-out
  const checkInWithGps = validateEmployeeSelfSubmission(
    {
      id: 'att-emp-gps',
      employeeId: 'emp-gps',
      date: today,
      status: 'Late',
      checkInTime: '10:15',
      checkInLat: 23.810332,
      checkInLng: 90.412518,
      checkInAccuracy: 18,
      checkInLocationAt: '2026-12-13T04:15:00.000Z',
      notes: 'Arrived',
    },
    [],
    'emp-gps',
    today
  );
  assert.ok(checkInWithGps);
  assert.equal(checkInWithGps.checkInLat, 23.810332);
  assert.equal(checkInWithGps.checkInLng, 90.412518);
  assert.equal(checkInWithGps.checkInAccuracy, 18);

  const punchOutWithGps = validateEmployeeSelfSubmission(
    {
      id: 'att-emp-gps',
      employeeId: 'emp-gps',
      date: today,
      status: 'Late',
      checkOutTime: '19:00',
      workingHours: 8.8,
      overtimeHours: 0,
    },
    [checkInWithGps],
    'emp-gps',
    today
  );
  assert.ok(punchOutWithGps);
  assert.equal(punchOutWithGps.checkInLat, 23.810332);
  assert.equal(punchOutWithGps.checkInLng, 90.412518);
  assert.equal(punchOutWithGps.checkInAccuracy, 18);

  // Drops invalid GPS coordinates instead of storing corrupt values
  const checkInBadGps = validateEmployeeSelfSubmission(
    {
      id: 'att-emp-bad',
      employeeId: 'emp-bad',
      date: today,
      status: 'Present',
      checkInTime: '09:50',
      checkInLat: 999,
      checkInLng: -500,
    },
    [],
    'emp-bad',
    today
  );
  assert.ok(checkInBadGps);
  assert.equal(checkInBadGps.checkInLat, undefined);
  assert.equal(checkInBadGps.checkInLng, undefined);
});

