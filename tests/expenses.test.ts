import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateEqualSplits,
  calculatePercentageSplits,
  computeCurrencyLedgers,
  createExpenseSchema,
  createSettlementSchema,
  simplifyDebts,
  type ExpenseSettlement,
  type ExpenseWithSplits,
} from '../src/shared/index';

test('calculateEqualSplits distributes remainder cents deterministically', () => {
  const splits = calculateEqualSplits(1000, [
    { participantName: 'You' },
    { participantName: 'Alex' },
    { participantName: 'Sam' },
  ]);

  assert.equal(splits.length, 3);
  assert.deepEqual(
    splits.map((s) => s.shareCents),
    [334, 333, 333]
  );
  assert.equal(
    splits.reduce((sum, s) => sum + s.shareCents, 0),
    1000
  );
});

test('calculatePercentageSplits uses largest remainder so total matches exactly', () => {
  const splits = calculatePercentageSplits(100, [
    { participantName: 'You', percentage: 33.33 },
    { participantName: 'Alex', percentage: 33.33 },
    { participantName: 'Sam', percentage: 33.34 },
  ]);

  assert.ok(splits);
  assert.equal(
    splits.reduce((sum, s) => sum + s.shareCents, 0),
    100
  );
});

test('simplifyDebts produces minimal transfers and settlements zero out balances', () => {
  const debts = simplifyDebts(
    [
      { name: 'You', netCents: 1500 },
      { name: 'Alex', netCents: -1000 },
      { name: 'Sam', netCents: -500 },
    ],
    'INR'
  );

  assert.deepEqual(debts, [
    { from: 'Alex', to: 'You', amountCents: 1000, currency: 'INR' },
    { from: 'Sam', to: 'You', amountCents: 500, currency: 'INR' },
  ]);

  const expenses: ExpenseWithSplits[] = [
    {
      expense: {
        id: 'e1',
        createdBy: 'u1',
        groupId: null,
        title: 'Dinner',
        category: 'food',
        currency: 'INR',
        amountCents: 1000,
        splitType: 'equal',
        paidByMemberId: null,
        paidByName: 'You',
        expenseDate: '2026-12-04',
        notes: null,
        createdAt: '',
        updatedAt: '',
      },
      splits: [
        {
          id: 's1',
          expenseId: 'e1',
          userId: 'u1',
          memberId: null,
          participantName: 'You',
          shareCents: 500,
          percentage: null,
        },
        {
          id: 's2',
          expenseId: 'e1',
          userId: 'u1',
          memberId: null,
          participantName: 'Alex',
          shareCents: 500,
          percentage: null,
        },
      ],
    },
  ];

  const settlements: ExpenseSettlement[] = [
    {
      id: 'st1',
      createdBy: 'u1',
      groupId: null,
      fromName: 'Alex',
      toName: 'You',
      fromMemberId: null,
      toMemberId: null,
      amountCents: 500,
      currency: 'INR',
      settledDate: '2026-12-04',
      note: null,
      createdAt: '',
    },
  ];

  const ledgers = computeCurrencyLedgers(expenses, settlements, ['You']);
  assert.equal(ledgers[0]?.yourNetCents, 0);
  assert.equal(ledgers[0]?.simplifiedDebts.length, 0);
});

test('expense & settlement schemas enforce exact totals and distinct parties', () => {
  assert.equal(
    createExpenseSchema.safeParse({
      title: 'Hotel',
      currency: 'INR',
      amountCents: 1000,
      splitType: 'exact',
      paidByName: 'You',
      expenseDate: '2026-12-04',
      participants: [
        { participantName: 'You', shareCents: 400 },
        { participantName: 'Alex', shareCents: 400 },
      ],
    }).success,
    false
  );

  assert.equal(
    createSettlementSchema.safeParse({
      fromName: 'Alex',
      toName: 'alex',
      amountCents: 500,
      currency: 'INR',
      settledDate: '2026-12-04',
    }).success,
    false
  );
});
