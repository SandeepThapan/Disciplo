import assert from 'node:assert/strict';
import test from 'node:test';
import {
  activitySchema,
  filterNotes,
  formatMinutes,
  newPasswordSchema,
  noteSchema,
  sortActivities,
  sortNotes,
  type Activity,
  type Note,
} from '../src/shared/index';

const activity = (id: string, startTime: string | null): Activity => ({
  id,
  title: id,
  category: 'other',
  activityDate: '2026-12-23',
  startTime,
  durationMinutes: null,
  details: null,
  createdAt: `2026-12-23T00:00:0${id}Z`,
});

test('sortActivities puts timed entries first in clock order', () => {
  const sorted = sortActivities([
    activity('1', null),
    activity('2', '18:00'),
    activity('3', '07:30'),
  ]);
  assert.deepEqual(sorted.map((a) => a.id), ['3', '2', '1']);
});

test('activitySchema needs a title and a sane duration', () => {
  const base = { title: 'Walk', activityDate: '2026-12-23' };
  assert.equal(activitySchema.safeParse(base).success, true);
  assert.equal(activitySchema.safeParse({ ...base, title: ' ' }).success, false);
  assert.equal(
    activitySchema.safeParse({ ...base, durationMinutes: 1441 }).success,
    false
  );
});

test('formatMinutes', () => {
  assert.equal(formatMinutes(45), '45m');
  assert.equal(formatMinutes(120), '2h');
  assert.equal(formatMinutes(135), '2h 15m');
});

test('notes: empty rejected, pinned first, search covers title and body', () => {
  assert.equal(noteSchema.safeParse({ title: ' ', body: '\n' }).success, false);
  assert.equal(noteSchema.safeParse({ body: 'milk' }).success, true);
  const note = (id: string, isPinned: boolean, updatedAt: string): Note => ({
    id,
    title: `Title ${id}`,
    body: `body ${id}`,
    isPinned,
    updatedAt,
  });
  const notes = [note('a', false, '3'), note('b', true, '1'), note('c', false, '4')];
  assert.deepEqual(sortNotes(notes).map((n) => n.id), ['b', 'c', 'a']);
  assert.deepEqual(filterNotes(notes, 'BODY c').map((n) => n.id), ['c']);
});

test('newPasswordSchema enforces length and confirmation', () => {
  const check = (password: string, confirmPassword: string) =>
    newPasswordSchema.safeParse({ password, confirmPassword }).success;
  assert.equal(check('longenough', 'longenough'), true);
  assert.equal(check('short', 'short'), false);
  assert.equal(check('longenough', 'different1'), false);
});
