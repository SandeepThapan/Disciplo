import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addDays,
  formatDisplayDate,
  getDayOfWeek,
  getLogicalToday,
} from '../src/shared/utils/date';

test('getLogicalToday respects dayStartHour before boundary', () => {
  // 2026-12-03T02:30:00Z with dayStartHour = 4 should still be 2026-12-02
  const now = new Date('2026-12-03T02:30:00.000Z');
  assert.equal(getLogicalToday('UTC', 4, now), '2026-12-02');
});

test('getLogicalToday respects dayStartHour after boundary', () => {
  const now = new Date('2026-12-03T05:00:00.000Z');
  assert.equal(getLogicalToday('UTC', 4, now), '2026-12-03');
});

test('getLogicalToday converts UTC instant into target timezone', () => {
  // 2026-12-03T20:00:00Z is already 2026-12-04 01:00 in Asia/Karachi (UTC+5)
  const now = new Date('2026-12-03T20:00:00.000Z');
  assert.equal(getLogicalToday('Asia/Karachi', 0, now), '2026-12-04');
  assert.equal(getLogicalToday('America/New_York', 0, now), '2026-12-03');
});

test('addDays handles month and leap year rollovers cleanly', () => {
  assert.equal(addDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addDays('2024-02-29', 1), '2024-03-01');
  assert.equal(addDays('2026-12-01', -1), '2026-11-30');
});

test('getDayOfWeek returns 0 for Sunday through 6 for Saturday', () => {
  // 2026-12-03 is Thursday (4)
  assert.equal(getDayOfWeek('2026-12-03'), 4);
  assert.equal(getDayOfWeek('2026-12-06'), 0);
});

test('formatDisplayDate labels Today and Yesterday', () => {
  assert.match(formatDisplayDate('2026-12-03', '2026-12-03'), /^Today · /);
  assert.match(formatDisplayDate('2026-12-02', '2026-12-03'), /^Yesterday · /);
});
