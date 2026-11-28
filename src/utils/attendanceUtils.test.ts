import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseTimeToMinutes,
  formatTime12Hour,
  evaluateCheckInStatus,
  calculateShiftMetrics,
  formatBDT,
  buildDailyReportData,
} from './attendanceUtils';
import { Employee } from '../types';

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
