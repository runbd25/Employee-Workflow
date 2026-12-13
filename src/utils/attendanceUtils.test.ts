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
    "ID,Name,Father's Name,Mother's Name,NID,Role,Department,Email,Phone,Hired Date,Monthly Salary (BDT),Status"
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

