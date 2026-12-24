import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_APP_TIMEZONE,
  getLocalClockDisplay,
  getLocalDateString,
  getLocalTimeString24,
  getLocalYearMonth,
  resolveIanaTimezone,
} from './dateUtils.ts';

test('resolveIanaTimezone maps human-readable Dhaka labels and validates fallbacks', () => {
  assert.equal(resolveIanaTimezone(undefined), DEFAULT_APP_TIMEZONE);
  assert.equal(resolveIanaTimezone('Asia/Dhaka (BST)'), 'Asia/Dhaka');
  assert.equal(resolveIanaTimezone('BST'), 'Asia/Dhaka');
  assert.equal(resolveIanaTimezone('UTC'), 'UTC');
  assert.equal(resolveIanaTimezone('Asia/Kolkata (IST)'), 'Asia/Kolkata');
  assert.equal(resolveIanaTimezone('Invalid/Zone'), 'Asia/Dhaka');
});

test('getLocalDateString returns Dec 25 at 01:39 AM Dhaka time instead of Dec 24 UTC', () => {
  // 2026-12-24T19:39:38.000Z === 2026-12-25 01:39:38 AM Asia/Dhaka (UTC+6)
  const ref = new Date('2026-12-24T19:39:38.000Z');

  assert.equal(getLocalDateString(0, 'Asia/Dhaka (BST)', ref), '2026-12-25');
  assert.equal(getLocalDateString(1, 'Asia/Dhaka (BST)', ref), '2026-12-24');
  assert.equal(getLocalYearMonth('Asia/Dhaka (BST)', ref), '2026-12');
  assert.equal(getLocalTimeString24('Asia/Dhaka (BST)', ref), '01:39');
  assert.equal(getLocalClockDisplay('Asia/Dhaka (BST)', ref), '01:39:38 AM');

  // UTC still sees Dec 24 at the exact same instant
  assert.equal(getLocalDateString(0, 'UTC', ref), '2026-12-24');
});

test('getLocalDateString rolls across month and year boundaries accurately', () => {
  // 2026-12-31T18:10:00.000Z === 2027-01-01 00:10:00 AM Asia/Dhaka
  const ref = new Date('2026-12-31T18:10:00.000Z');
  assert.equal(getLocalDateString(0, 'Asia/Dhaka', ref), '2027-01-01');
  assert.equal(getLocalDateString(1, 'Asia/Dhaka', ref), '2026-12-31');
  assert.equal(getLocalTimeString24('Asia/Dhaka', ref), '00:10');
});
