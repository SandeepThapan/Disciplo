import { z } from 'zod';

export const expenseGroupCategorySchema = z.enum([
  'trip',
  'home',
  'couple',
  'friends',
  'work',
  'general',
]);

export const expenseCategorySchema = z.enum([
  'food',
  'travel',
  'rent',
  'utilities',
  'shopping',
  'entertainment',
  'health',
  'general',
]);

export const expenseSplitTypeSchema = z.enum(['equal', 'exact', 'percentage']);

export const currencySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, 'Currency must be a 3-letter ISO code (e.g. INR, USD).');

export const groupMemberInputSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'Member name is required.')
    .max(80, 'Member name cannot exceed 80 characters.'),
  email: z
    .string()
    .trim()
    .email('Enter a valid email address.')
    .nullable()
    .optional(),
});

export const createExpenseGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Group name is required.')
    .max(80, 'Group name cannot exceed 80 characters.'),
  description: z
    .string()
    .trim()
    .max(300, 'Description cannot exceed 300 characters.')
    .nullable()
    .optional(),
  category: expenseGroupCategorySchema.default('general'),
  currency: currencySchema.default('INR'),
  selfName: z.string().trim().min(1).max(80).default('You'),
  members: z.array(groupMemberInputSchema).max(30).default([]),
});

export const expenseParticipantInputSchema = z.object({
  memberId: z.string().uuid().nullable().optional(),
  participantName: z
    .string()
    .trim()
    .min(1, 'Participant name is required.')
    .max(80),
  shareCents: z.number().int().min(0).optional(),
  percentage: z.number().min(0).max(100).optional(),
});

export const createExpenseSchema = z
  .object({
    groupId: z.string().uuid().nullable().optional(),
    title: z
      .string()
      .trim()
      .min(1, 'Expense title is required.')
      .max(120, 'Expense title cannot exceed 120 characters.'),
    category: expenseCategorySchema.default('general'),
    currency: currencySchema.default('INR'),
    amountCents: z
      .number()
      .int()
      .positive('Amount must be greater than zero.'),
    splitType: expenseSplitTypeSchema.default('equal'),
    paidByMemberId: z.string().uuid().nullable().optional(),
    paidByName: z
      .string()
      .trim()
      .min(1, 'Select who paid.')
      .max(80),
    expenseDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD.'),
    notes: z.string().trim().max(500).nullable().optional(),
    participants: z
      .array(expenseParticipantInputSchema)
      .min(1, 'Select at least one participant to split with.'),
  })
  .superRefine((data, ctx) => {
    if (data.splitType === 'exact') {
      const total = data.participants.reduce(
        (sum, p) => sum + (p.shareCents ?? 0),
        0
      );
      if (total !== data.amountCents) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Exact split shares must sum to the total expense amount.',
          path: ['participants'],
        });
      }
    }

    if (data.splitType === 'percentage') {
      const totalPct = data.participants.reduce(
        (sum, p) => sum + (p.percentage ?? 0),
        0
      );
      if (Math.abs(totalPct - 100) > 0.05) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Percentage shares must add up to 100%.',
          path: ['participants'],
        });
      }
    }
  });

export const createSettlementSchema = z
  .object({
    groupId: z.string().uuid().nullable().optional(),
    fromName: z.string().trim().min(1, 'Payer name is required.').max(80),
    toName: z.string().trim().min(1, 'Recipient name is required.').max(80),
    fromMemberId: z.string().uuid().nullable().optional(),
    toMemberId: z.string().uuid().nullable().optional(),
    amountCents: z.number().int().positive('Settlement must be greater than 0.'),
    currency: currencySchema.default('INR'),
    settledDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD.'),
    note: z.string().trim().max(300).nullable().optional(),
  })
  .refine(
    (data) =>
      data.fromName.trim().toLowerCase() !== data.toName.trim().toLowerCase(),
    {
      message: 'Payer and recipient must be different people.',
      path: ['toName'],
    }
  );

export const sendFriendRequestSchema = z.object({
  recipientEmail: z
    .string()
    .trim()
    .email('Enter a valid friend email address.')
    .max(254),
  recipientName: z.string().trim().max(80).nullable().optional(),
  groupId: z.string().uuid().nullable().optional(),
});

export type GroupMemberInput = z.infer<typeof groupMemberInputSchema>;
export type CreateExpenseGroupInput = z.infer<typeof createExpenseGroupSchema>;
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type CreateSettlementInput = z.infer<typeof createSettlementSchema>;
export type SendFriendRequestInput = z.infer<typeof sendFriendRequestSchema>;
