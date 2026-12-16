import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getLimitStatus,
  logAppUsageSchema,
  saveUsageLimitSchema,
  summarizeUsageAgainstLimits,
  type AppUsageLimit,
  type AppUsageLog,
} from '../src/shared/index';

test('getLimitStatus classifies under, near (>=80%), and over (>100%)', () => {
  assert.equal(getLimitStatus(10, 30), 'under');
  assert.equal(getLimitStatus(24, 30), 'near');
  assert.equal(getLimitStatus(30, 30), 'near');
  assert.equal(getLimitStatus(31, 30), 'over');
});

test('summarizeUsageAgainstLimits computes budget, exceeded count, and untracked logs', () => {
  const limits: AppUsageLimit[] = [
    {
      id: 'lim-1',
      userId: 'u1',
      platform: 'instagram',
      displayName: 'Instagram',
      dailyLimitMinutes: 30,
      isActive: true,
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'lim-2',
      userId: 'u1',
      platform: 'youtube',
      displayName: 'YouTube',
      dailyLimitMinutes: 45,
      isActive: true,
      createdAt: '',
      updatedAt: '',
    },
  ];

  const logs: AppUsageLog[] = [
    {
      id: 'log-1',
      userId: 'u1',
      limitId: 'lim-1',
      platform: 'instagram',
      appName: 'Instagram',
      logDate: '2026-12-03',
      durationMinutes: 40,
      source: 'manual',
      note: null,
      loggedAt: '',
    },
    {
      id: 'log-2',
      userId: 'u1',
      limitId: null,
      platform: 'reddit',
      appName: 'Reddit',
      logDate: '2026-12-03',
      durationMinutes: 15,
      source: 'manual',
      note: null,
      loggedAt: '',
    },
  ];

  const summary = summarizeUsageAgainstLimits(limits, logs);
  assert.equal(summary.totalUsedMinutes, 55);
  assert.equal(summary.totalBudgetMinutes, 75);
  assert.equal(summary.remainingBudgetMinutes, 20);
  assert.equal(summary.limitsExceededCount, 1);
  assert.equal(summary.untrackedLogs.length, 1);
  assert.equal(summary.limitSummaries[0]?.status, 'over');
  assert.equal(summary.limitSummaries[1]?.status, 'under');
});

test('social usage schemas validate limits and durations', () => {
  assert.equal(
    saveUsageLimitSchema.safeParse({
      platform: 'instagram',
      displayName: 'Instagram',
      dailyLimitMinutes: 2,
    }).success,
    false
  );
  assert.equal(
    logAppUsageSchema.safeParse({
      platform: 'youtube',
      appName: 'YouTube',
      logDate: '2026-12-03',
      durationMinutes: 25,
    }).success,
    true
  );
});
