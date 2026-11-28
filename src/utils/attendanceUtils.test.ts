import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseTimeToMinutes,
  formatTime12Hour,
  evaluateCheckInStatus,
  calculateShiftMetrics,
  formatBDT,
} from './attendanceUtils';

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
