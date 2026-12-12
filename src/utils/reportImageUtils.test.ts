import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDailyReportImageFileName,
  buildDailyReportImageLayout,
  formatReportReadableDate,
  getReportAvatarInitials,
} from './reportImageUtils';
import { PrintableAttendanceSummary } from './attendanceUtils';

const sampleSummary: PrintableAttendanceSummary = {
  totalStaff: 2,
  presentCount: 1,
  lateCount: 1,
  absentCount: 0,
  leaveCount: 0,
  rows: [
    {
      sl: 1,
      employeeId: 'emp-1',
      employeeName: 'Ayesha Rahman',
      avatarUrl: '',
      role: 'Senior Engineer',
      department: 'Engineering',
      status: 'Present',
      checkInDisplay: '9:55 AM',
      checkOutDisplay: '7:00 PM',
      remarks: 'On time',
    },
    {
      sl: 2,
      employeeId: 'emp-2',
      employeeName: 'Tariq Hasan',
      avatarUrl: '',
      role: 'Operations Lead',
      department: 'Operations',
      status: 'Late',
      checkInDisplay: '10:25 AM',
      checkOutDisplay: '7:00 PM',
      remarks: 'Traffic',
    },
  ],
};

test('buildDailyReportImageFileName sanitizes date into a clean PNG filename', () => {
  assert.equal(buildDailyReportImageFileName('2026-12-12'), 'runbd_daily_attendance_2026-12-12.png');
  assert.equal(buildDailyReportImageFileName('2026/12/12'), 'runbd_daily_attendance_2026-12-12.png');
});

test('getReportAvatarInitials extracts clean two-letter initials', () => {
  assert.equal(getReportAvatarInitials('Ayesha Rahman'), 'AR');
  assert.equal(getReportAvatarInitials('Nadia'), 'NA');
  assert.equal(getReportAvatarInitials(''), 'EM');
});

test('buildDailyReportImageLayout computes dynamic canvas geometry for empty and populated reports', () => {
  const populated = buildDailyReportImageLayout(sampleSummary, {
    companyName: 'RunBD',
    selectedDate: '2026-12-12',
    workStartTime: '10:00',
    workEndTime: '19:00',
    adminName: 'RunBD Admin',
    printedAt: 'Dec 12, 2026, 04:15 PM',
  });

  assert.equal(populated.width, 1120);
  assert.equal(populated.rows.length, 2);
  assert.equal(populated.shiftLabel, '10:00 AM – 7:00 PM');
  assert.equal(populated.fileName, 'runbd_daily_attendance_2026-12-12.png');
  assert.ok(populated.formattedDate.startsWith('2026-12-12'));
  assert.equal(formatReportReadableDate('2026-12-12').includes('2026'), true);
  assert.equal(populated.rows[1].y - populated.rows[0].y, populated.rowHeight);

  const empty = buildDailyReportImageLayout(
    { totalStaff: 0, presentCount: 0, lateCount: 0, absentCount: 0, leaveCount: 0, rows: [] },
    {
      companyName: '',
      selectedDate: '2026-12-12',
      workStartTime: '10:00',
      workEndTime: '19:00',
      printedAt: 'Dec 12, 2026',
    }
  );
  assert.equal(empty.safeCompany, 'RunBD');
  assert.ok(populated.height > empty.height);
});
