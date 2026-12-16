import type {
  Database,
  SocialPlatform,
  UsageLogSource,
} from '../types/database';

export interface AppUsageLimit {
  id: string;
  userId: string;
  platform: SocialPlatform;
  displayName: string;
  dailyLimitMinutes: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AppUsageLog {
  id: string;
  userId: string;
  limitId: string | null;
  platform: SocialPlatform;
  appName: string;
  logDate: string;
  durationMinutes: number;
  source: UsageLogSource;
  note: string | null;
  loggedAt: string;
}

export type LimitStatus = 'under' | 'near' | 'over';

export interface LimitUsageSummary {
  limit: AppUsageLimit;
  log: AppUsageLog | null;
  usedMinutes: number;
  remainingMinutes: number;
  percentUsed: number;
  status: LimitStatus;
}

export interface DailyUsageOverview {
  totalUsedMinutes: number;
  totalBudgetMinutes: number;
  remainingBudgetMinutes: number;
  limitsExceededCount: number;
  limitSummaries: LimitUsageSummary[];
  untrackedLogs: AppUsageLog[];
}

export const SOCIAL_PLATFORMS: Array<{
  value: SocialPlatform;
  label: string;
  color: string;
}> = [
  { value: 'instagram', label: 'Instagram', color: '#E1306C' },
  { value: 'tiktok', label: 'TikTok', color: '#0EA5E9' },
  { value: 'youtube', label: 'YouTube', color: '#EF4444' },
  { value: 'x', label: 'X / Twitter', color: '#71717A' },
  { value: 'reddit', label: 'Reddit', color: '#F97316' },
  { value: 'facebook', label: 'Facebook', color: '#3B82F6' },
  { value: 'snapchat', label: 'Snapchat', color: '#EAB308' },
  { value: 'other', label: 'Other', color: '#8B5CF6' },
];

type LimitRow = Database['public']['Tables']['app_usage_limits']['Row'];
type LogRow = Database['public']['Tables']['app_usage_logs']['Row'];

export function mapRowToUsageLimit(row: LimitRow): AppUsageLimit {
  return {
    id: row.id,
    userId: row.user_id,
    platform: row.platform,
    displayName: row.display_name,
    dailyLimitMinutes: row.daily_limit_minutes,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapRowToUsageLog(row: LogRow): AppUsageLog {
  return {
    id: row.id,
    userId: row.user_id,
    limitId: row.limit_id,
    platform: row.platform,
    appName: row.app_name,
    logDate: row.log_date,
    durationMinutes: row.duration_minutes,
    source: row.source,
    note: row.note,
    loggedAt: row.logged_at,
  };
}

export function getLimitStatus(usedMinutes: number, limitMinutes: number): LimitStatus {
  if (limitMinutes <= 0) return usedMinutes > 0 ? 'over' : 'under';
  if (usedMinutes > limitMinutes) return 'over';
  if (usedMinutes / limitMinutes >= 0.8) return 'near';
  return 'under';
}

export function summarizeUsageAgainstLimits(
  limits: AppUsageLimit[],
  logs: AppUsageLog[]
): DailyUsageOverview {
  const activeLimits = limits.filter((l) => l.isActive);
  const matchedLogIds = new Set<string>();

  const limitSummaries: LimitUsageSummary[] = activeLimits.map((limit) => {
    const matched =
      logs.find(
        (log) =>
          log.limitId === limit.id ||
          log.appName.toLowerCase() === limit.displayName.toLowerCase()
      ) ?? null;

    if (matched) matchedLogIds.add(matched.id);

    const usedMinutes = matched?.durationMinutes ?? 0;
    const remainingMinutes = Math.max(0, limit.dailyLimitMinutes - usedMinutes);
    const percentUsed =
      limit.dailyLimitMinutes > 0
        ? Math.round((usedMinutes / limit.dailyLimitMinutes) * 100)
        : 0;
    const status = getLimitStatus(usedMinutes, limit.dailyLimitMinutes);

    return {
      limit,
      log: matched,
      usedMinutes,
      remainingMinutes,
      percentUsed,
      status,
    };
  });

  const untrackedLogs = logs.filter((l) => !matchedLogIds.has(l.id));
  const totalUsedMinutes = logs.reduce((sum, l) => sum + l.durationMinutes, 0);
  const totalBudgetMinutes = activeLimits.reduce(
    (sum, l) => sum + l.dailyLimitMinutes,
    0
  );
  const remainingBudgetMinutes = totalBudgetMinutes - totalUsedMinutes;
  const limitsExceededCount = limitSummaries.filter(
    (s) => s.status === 'over'
  ).length;

  return {
    totalUsedMinutes,
    totalBudgetMinutes,
    remainingBudgetMinutes,
    limitsExceededCount,
    limitSummaries,
    untrackedLogs,
  };
}
