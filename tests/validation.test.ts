import assert from 'node:assert/strict';
import test from 'node:test';
import {
  adminSuspendUserSchema,
  adminUpdateRoleSchema,
  createHabitSchema,
  createRoutineSchema,
  createTaskSchema,
  reminderSchema,
  signUpSchema,
  startFocusSessionSchema,
  updateProfileSchema,
} from '../src/shared/index';

test('signUpSchema rejects mismatched passwords', () => {
  const res = signUpSchema.safeParse({
    fullName: 'Alex Mercer',
    email: 'alex@example.com',
    password: 'password123',
    confirmPassword: 'password456',
    timezone: 'UTC',
  });
  assert.equal(res.success, false);
});

test('updateProfileSchema validates username, dayStartHour, and focus goal', () => {
  assert.equal(
    updateProfileSchema.safeParse({ username: 'bad-name!' }).success,
    false
  );
  assert.equal(
    updateProfileSchema.safeParse({ dayStartHour: 15 }).success,
    false
  );
  assert.equal(
    updateProfileSchema.safeParse({ dailyFocusGoalMinutes: 10 }).success,
    false
  );
  assert.equal(
    updateProfileSchema.safeParse({
      username: 'alex_mercer',
      dayStartHour: 4,
      dailyFocusGoalMinutes: 120,
      themePreference: 'dark',
    }).success,
    true
  );
});

test('createHabitSchema requires unit for quantitative habits', () => {
  assert.equal(
    createHabitSchema.safeParse({
      title: 'Read',
      habitType: 'quantitative',
      targetValue: 20,
    }).success,
    false
  );

  assert.equal(
    createHabitSchema.safeParse({
      title: 'Read',
      habitType: 'quantitative',
      targetValue: 20,
      unit: 'pages',
    }).success,
    true
  );
});

test('createRoutineSchema requires at least one step', () => {
  assert.equal(
    createRoutineSchema.safeParse({
      title: 'Morning',
      steps: [],
    }).success,
    false
  );
});

test('createTaskSchema validates priority and estimatedPomodoros', () => {
  assert.equal(
    createTaskSchema.safeParse({
      title: 'Deep work deliverable',
      priority: 'high',
      estimatedPomodoros: 3,
    }).success,
    true
  );
  assert.equal(
    createTaskSchema.safeParse({
      title: 'Too many',
      estimatedPomodoros: 25,
    }).success,
    false
  );
});

test('startFocusSessionSchema enforces 60s minimum duration', () => {
  assert.equal(
    startFocusSessionSchema.safeParse({
      mode: 'pomodoro',
      plannedDurationSec: 30,
      sessionDate: '2026-12-03',
    }).success,
    false
  );
});

test('reminderSchema requires targetId when targetType is not general', () => {
  assert.equal(
    reminderSchema.safeParse({
      targetType: 'habit',
      title: 'Hydrate',
      reminderTime: '08:00',
    }).success,
    false
  );

  assert.equal(
    reminderSchema.safeParse({
      targetType: 'general',
      title: 'Evening Shutdown',
      reminderTime: '21:30',
    }).success,
    true
  );
});

test('admin schemas validate UUIDs and role enums', () => {
  assert.equal(
    adminUpdateRoleSchema.safeParse({
      targetUserId: 'not-a-uuid',
      nextRole: 'admin',
    }).success,
    false
  );
  assert.equal(
    adminUpdateRoleSchema.safeParse({
      targetUserId: '550e8400-e29b-41d4-a716-446655440000',
      nextRole: 'admin',
    }).success,
    true
  );
  assert.equal(
    adminSuspendUserSchema.safeParse({
      targetUserId: '550e8400-e29b-41d4-a716-446655440000',
      suspended: true,
    }).success,
    true
  );
});
