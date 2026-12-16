export const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const DAY_SHORT_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

export function getLogicalToday(
  timezone = 'UTC',
  dayStartHour = 0,
  now: Date = new Date()
): string {
  const shifted = new Date(now.getTime() - dayStartHour * 60 * 60 * 1000);
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(shifted);
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback to UTC if timezone string is invalid
  }
  return shifted.toISOString().slice(0, 10);
}

export function parseDateString(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
}

export function addDays(dateStr: string, delta: number): string {
  const date = parseDateString(dateStr);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

export function getDayOfWeek(dateStr: string): number {
  return parseDateString(dateStr).getUTCDay();
}

export function formatDisplayDate(dateStr: string, todayStr: string): string {
  const date = parseDateString(dateStr);
  const formatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);

  if (dateStr === todayStr) {
    return `Today · ${formatted}`;
  }
  if (dateStr === addDays(todayStr, -1)) {
    return `Yesterday · ${formatted}`;
  }
  return formatted;
}
