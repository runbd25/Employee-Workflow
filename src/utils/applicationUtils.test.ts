import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateInclusiveDays,
  expandDateRange,
  buildApplicationTemplate,
  validateApplicationInput,
  computeApplicationCounts,
  filterApplications,
  buildLeaveAttendanceRecordsFromApplication,
  formatApplicationPlainText,
  buildApplicationFromEmployee,
  normalizeWhatsAppDigits,
  formatApplicationWhatsAppMessage,
  buildApplicationWhatsAppUrl,
} from './applicationUtils';

const sampleEmp = {
  id: 'emp-101',
  name: 'Shanaz',
  role: 'Call Center',
  department: 'Call Center',
  email: 'shanaz@example.com',
  phone: '+8801963560811',
};

test('calculateInclusiveDays computes accurate inclusive day spans', () => {
  assert.equal(calculateInclusiveDays('2026-12-20', '2026-12-20'), 1);
  assert.equal(calculateInclusiveDays('2026-12-20', '2026-12-22'), 3);
  assert.equal(calculateInclusiveDays('2026-12-25', '2026-12-20'), 0);
  assert.equal(calculateInclusiveDays('bad-date', '2026-12-20'), 0);
});

test('expandDateRange returns ordered inclusive ISO dates', () => {
  assert.deepEqual(expandDateRange('2026-12-30', '2027-01-02'), [
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02',
  ]);
  assert.deepEqual(expandDateRange('2026-12-25', '2026-12-20'), []);
});

test('buildApplicationTemplate produces Bengali and English leave drafts', () => {
  const bnDraft = buildApplicationTemplate({
    employeeName: 'Shanaz',
    employeeRole: 'Call Center',
    employeeDepartment: 'Call Center',
    companyName: 'RunBD',
    type: 'leave',
    leaveSubtype: 'Sick',
    language: 'bn',
    fromDate: '2026-12-20',
    toDate: '2026-12-21',
  });
  assert.match(bnDraft.subject, /অসুস্থতাজনিত ছুটি/);
  assert.match(bnDraft.body, /Shanaz/);
  assert.match(bnDraft.body, /RunBD/);

  const enDraft = buildApplicationTemplate({
    employeeName: 'Shanaz',
    employeeRole: 'Call Center',
    employeeDepartment: 'Call Center',
    companyName: 'RunBD',
    type: 'leave',
    leaveSubtype: 'Casual',
    language: 'en',
    fromDate: '2026-12-20',
    toDate: '2026-12-20',
  });
  assert.match(enDraft.subject, /Casual Leave/);
  assert.match(enDraft.body, /1 day/);
});

test('validateApplicationInput enforces required fields and valid date spans', () => {
  const invalid = validateApplicationInput({
    employeeId: '',
    subject: 'Hi',
    body: 'Short',
    fromDate: '2026-12-22',
    toDate: '2026-12-20',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.employeeId);
  assert.ok(invalid.errors.subject);
  assert.ok(invalid.errors.body);
  assert.ok(invalid.errors.toDate);

  const valid = validateApplicationInput({
    employeeId: 'emp-101',
    subject: 'Sick Leave Request',
    body: 'I am unwell today and kindly request one day of sick leave.',
    fromDate: '2026-12-20',
    toDate: '2026-12-21',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('buildLeaveAttendanceRecordsFromApplication creates Leave entries for every day', () => {
  const app = buildApplicationFromEmployee(sampleEmp, {
    type: 'leave',
    leaveSubtype: 'Sick',
    language: 'en',
    subject: 'Sick Leave',
    body: 'I have fever and need two days rest.',
    fromDate: '2026-12-20',
    toDate: '2026-12-21',
  });

  const recs = buildLeaveAttendanceRecordsFromApplication(app);
  assert.equal(recs.length, 2);
  assert.equal(recs[0].date, '2026-12-20');
  assert.equal(recs[0].status, 'Leave');
  assert.equal(recs[1].date, '2026-12-21');
  assert.match(recs[0].notes || '', /Sick Leave/);

  const wfhApp = { ...app, type: 'work_from_home' as const };
  assert.deepEqual(buildLeaveAttendanceRecordsFromApplication(wfhApp), []);
});

test('computeApplicationCounts, filterApplications, and formatApplicationPlainText work accurately', () => {
  const app1 = buildApplicationFromEmployee(sampleEmp, {
    type: 'leave',
    leaveSubtype: 'Sick',
    language: 'en',
    subject: 'Sick Leave Request',
    body: 'Feeling unwell, kindly grant leave.',
    fromDate: '2026-12-20',
    toDate: '2026-12-20',
  }, 0);
  const app2 = {
    ...buildApplicationFromEmployee(
      { ...sampleEmp, id: 'emp-102', name: 'Farhan' },
      {
        type: 'late_explanation',
        language: 'en',
        subject: 'Traffic Delay Explanation',
        body: 'Stuck in traffic due to heavy rain.',
        fromDate: '2026-12-19',
        toDate: '2026-12-19',
      },
      1
    ),
    status: 'Approved' as const,
  };

  const counts = computeApplicationCounts([app1, app2]);
  assert.deepEqual(counts, {
    total: 2,
    pending: 1,
    approved: 1,
    rejected: 0,
    pendingLeave: 1,
  });

  assert.equal(filterApplications([app1, app2], { status: 'Pending' }).length, 1);
  assert.equal(filterApplications([app1, app2], { searchQuery: 'traffic' }).length, 1);
  assert.equal(filterApplications([app1, app2], { type: 'leave' }).length, 1);

  const text = formatApplicationPlainText(app1, 'RunBD');
  assert.match(text, /RunBD/);
  assert.match(text, /Sick Leave Request/);
  assert.match(text, /Shanaz/);
});

test('WhatsApp notification helpers normalize BD numbers and build wa.me alert links', () => {
  assert.equal(normalizeWhatsAppDigits('+8801911334428'), '8801911334428');
  assert.equal(normalizeWhatsAppDigits('01911334428'), '8801911334428');
  assert.equal(normalizeWhatsAppDigits(''), '8801911334428');

  const bnApp = buildApplicationFromEmployee(sampleEmp, {
    type: 'leave',
    leaveSubtype: 'Sick',
    language: 'bn',
    subject: '১ দিনের অসুস্থতাজনিত ছুটি',
    body: 'শারীরিক অসুস্থতার কারণে আজ অফিসে আসতে পারছি না।',
    fromDate: '2026-12-20',
    toDate: '2026-12-20',
  });

  const msg = formatApplicationWhatsAppMessage(bnApp, 'RunBD', 'https://staff.runbd.org/');
  assert.match(msg, /নতুন আবেদন এসেছে/);
  assert.match(msg, /Shanaz/);
  assert.match(msg, /https:\/\/staff\.runbd\.org\/applications/);
  assert.match(msg, /https:\/\/staff\.runbd\.org\/attendance-portal/);

  const url = buildApplicationWhatsAppUrl(
    bnApp,
    '+8801911334428',
    'RunBD',
    'https://staff.runbd.org'
  );
  assert.ok(url.startsWith('https://wa.me/8801911334428?text='));
  assert.match(decodeURIComponent(url), /Shanaz/);
});

