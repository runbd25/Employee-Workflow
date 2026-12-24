export const DEFAULT_APP_TIMEZONE = 'Asia/Dhaka';

const TIMEZONE_ALIAS_MAP: Record<string, string> = {
  'asia/dhaka (bst)': 'Asia/Dhaka',
  'asia/dhaka': 'Asia/Dhaka',
  bst: 'Asia/Dhaka',
  dhaka: 'Asia/Dhaka',
  bangladesh: 'Asia/Dhaka',
  'utc+6': 'Asia/Dhaka',
  'gmt+6': 'Asia/Dhaka',
  utc: 'UTC',
  gmt: 'UTC',
};

/**
 * Resolves a human-readable company timezone setting (e.g. "Asia/Dhaka (BST)")
 * into a valid IANA timezone identifier usable with Intl.DateTimeFormat.
 */
export function resolveIanaTimezone(rawTimezone?: string): string {
  const cleaned = (rawTimezone || '').trim();
  if (!cleaned) return DEFAULT_APP_TIMEZONE;

  const lower = cleaned.toLowerCase();
  if (TIMEZONE_ALIAS_MAP[lower]) {
    return TIMEZONE_ALIAS_MAP[lower];
  }

  // Strip optional trailing parenthetical label, e.g. "Asia/Kolkata (IST)" -> "Asia/Kolkata"
  const candidate = cleaned.replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (!candidate) return DEFAULT_APP_TIMEZONE;

  const candidateLower = candidate.toLowerCase();
  if (TIMEZONE_ALIAS_MAP[candidateLower]) {
    return TIMEZONE_ALIAS_MAP[candidateLower];
  }

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return DEFAULT_APP_TIMEZONE;
  }
}

function getDatePartsInTimezone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }
  const hourNum = map.hour === '24' ? 0 : Number(map.hour || '0');
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: hourNum,
    minute: Number(map.minute || '0'),
    second: Number(map.second || '0'),
  };
}

/**
 * Returns YYYY-MM-DD in the company's timezone (default Asia/Dhaka),
 * preventing the UTC date lag bug between 12:00 AM and 5:59 AM local time.
 */
export function getLocalDateString(
  daysAgo: number = 0,
  rawTimezone?: string,
  now: Date = new Date()
): string {
  const timeZone = resolveIanaTimezone(rawTimezone);
  const { year, month, day } = getDatePartsInTimezone(now, timeZone);
  const utcAnchor = new Date(Date.UTC(year, month - 1, day));
  utcAnchor.setUTCDate(utcAnchor.getUTCDate() - daysAgo);
  const y = utcAnchor.getUTCFullYear();
  const m = String(utcAnchor.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utcAnchor.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalYearMonth(
  rawTimezone?: string,
  now: Date = new Date()
): string {
  return getLocalDateString(0, rawTimezone, now).slice(0, 7);
}

/**
 * Returns HH:mm (24-hour) in the company's timezone (default Asia/Dhaka).
 */
export function getLocalTimeString24(
  rawTimezone?: string,
  now: Date = new Date()
): string {
  const timeZone = resolveIanaTimezone(rawTimezone);
  const { hour, minute } = getDatePartsInTimezone(now, timeZone);
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/**
 * Returns localized clock string (e.g. "01:39:38 AM") in the company's timezone.
 */
export function getLocalClockDisplay(
  rawTimezone?: string,
  now: Date = new Date()
): string {
  const timeZone = resolveIanaTimezone(rawTimezone);
  return now.toLocaleTimeString('en-US', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}
