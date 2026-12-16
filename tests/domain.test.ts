import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildReportCsv,
  computeElapsedSeconds,
  computeRemainingSeconds,
  formatCountdown,
  formatFrequencySummary,
  formatReminderDays,
  getPeriodDateRange,
  isHabitScheduledOnDate,
  isTaskOverdue,
  stepPeriodAnchor,
  sumFocusedMinutes,
  type FocusSession,
  type PeriodAnalyticsReport,
} from '../src/shared/index';

test('isHabitScheduledOnDate evaluates daily, specific_days, and weekly_target', () => {
  assert.equal(
    isHabitScheduledOnDate(
      { frequencyType: 'daily', scheduledDays: [0, 1, 2, 3, 4, 5, 6] },
      '2026-12-03'
    ),
    true
  );
  // 2026-12-03 is Thursday (4)
  assert.equal(
    isHabitScheduledOnDate(
      { frequencyType: 'specific_days', scheduledDays: [1, 3, 5] },
      '2026-12-03'
    ),
    false
  );
  assert.equal(
    isHabitScheduledOnDate(
      { frequencyType: 'specific_days', scheduledDays: [1, 4] },
      '2026-12-03'
    ),
    true
  );
  assert.equal(
    isHabitScheduledOnDate(
      { frequencyType: 'weekly_target', scheduledDays: [1, 2] },
      '2026-12-03'
    ),
    true
  );
});

test('formatFrequencySummary formats cleanly', () => {
  assert.equal(
    formatFrequencySummary({
      frequencyType: 'daily',
      scheduledDays: [0, 1, 2, 3, 4, 5, 6],
      weeklyTargetCount: 7,
    }),
    'Every day'
  );
  assert.equal(
    formatFrequencySummary({
      frequencyType: 'weekly_target',
      scheduledDays: [0, 1, 2, 3, 4, 5, 6],
      weeklyTargetCount: 4,
    }),
    '4x / week'
  );
});

test('isTaskOverdue only flags open tasks strictly before today', () => {
  assert.equal(
    isTaskOverdue({ dueDate: '2026-12-02', status: 'pending' }, '2026-12-03'),
    true
  );
  assert.equal(
    isTaskOverdue({ dueDate: '2026-12-03', status: 'pending' }, '2026-12-03'),
    false
  );
  assert.equal(
    isTaskOverdue({ dueDate: '2026-12-01', status: 'completed' }, '2026-12-03'),
    false
  );
  assert.equal(
    isTaskOverdue({ dueDate: null, status: 'pending' }, '2026-12-03'),
    false
  );
});

test('focus timer calculations are timestamp-accurate', () => {
  const startedAt = '2026-12-03T10:00:00.000Z';
  const nowAfter10m = new Date('2026-12-03T10:10:00.000Z').getTime();

  assert.equal(
    computeElapsedSeconds({ startedAt, plannedDurationSec: 1500 }, nowAfter10m),
    600
  );
  assert.equal(
    computeRemainingSeconds({ startedAt, plannedDurationSec: 1500 }, nowAfter10m),
    900
  );
  assert.equal(formatCountdown(900), '15:00');
  assert.equal(formatCountdown(3665), '01:01:05');
});

test('sumFocusedMinutes excludes breaks and abandoned sessions', () => {
  const base: Omit<FocusSession, 'id' | 'mode' | 'status' | 'actualDurationSec'> = {
    userId: 'u1',
    taskId: null,
    habitId: null,
    plannedDurationSec: 1500,
    sessionDate: '2026-12-03',
    startedAt: '2026-12-03T10:00:00.000Z',
    endedAt: '2026-12-03T10:25:00.000Z',
    note: null,
    createdAt: '2026-12-03T10:00:00.000Z',
  };

  const minutes = sumFocusedMinutes([
    { ...base, id: '1', mode: 'pomodoro', status: 'completed', actualDurationSec: 1500 },
    { ...base, id: '2', mode: 'deep_work', status: 'completed', actualDurationSec: 3000 },
    { ...base, id: '3', mode: 'short_break', status: 'completed', actualDurationSec: 300 },
    { ...base, id: '4', mode: 'pomodoro', status: 'abandoned', actualDurationSec: 600 },
  ]);

  assert.equal(minutes, 75);
});

test('formatReminderDays collapses weekdays and weekends', () => {
  assert.equal(formatReminderDays([1, 2, 3, 4, 5]), 'Weekdays');
  assert.equal(formatReminderDays([0, 6]), 'Weekends');
  assert.equal(formatReminderDays([0, 1, 2, 3, 4, 5, 6]), 'Every day');
});

test('analytics period ranges and CSV export format properly', () => {
  assert.deepEqual(getPeriodDateRange('weekly', '2026-12-03'), {
    startDate: '2026-11-27',
    endDate: '2026-12-03',
  });
  assert.equal(stepPeriodAnchor('monthly', '2026-12-03', -1), '2026-11-03');

  const report: PeriodAnalyticsReport = {
    startDate: '2026-12-03',
    endDate: '2026-12-03',
    summary: {
      totalHabitsScheduled: 2,
      totalHabitsCompleted: 2,
      habitCompletionRate: 100,
      totalRoutineStepsScheduled: 3,
      totalRoutineStepsCompleted: 3,
      totalTasksCompleted: 1,
      totalFocusMinutes: 50,
      averageDisciplineScore: 90,
      focusGoalMinutes: 120,
    },
    dailySeries: [
      {
        date: '2026-12-03',
        habitsScheduled: 2,
        habitsCompleted: 2,
        routineStepsScheduled: 3,
        routineStepsCompleted: 3,
        tasksCompleted: 1,
        focusMinutes: 50,
        disciplineScore: 90,
      },
    ],
    habitBreakdown: [],
    categoryBreakdown: [],
  };

  const csv = buildReportCsv(report);
  assert.equal(
    csv,
    'date,habits_scheduled,habits_completed,routine_steps_scheduled,routine_steps_completed,tasks_completed,focus_minutes,discipline_score\n2026-12-03,2,2,3,3,1,50,90'
  );
});
