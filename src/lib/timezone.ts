/**
 * Shared timezone configuration and formatting helpers for Al-Itqan Institute.
 *
 * Authoritative timestamps are always stored in UTC (ISO 8601 / TIMESTAMPTZ).
 * Human-facing dates, "today" boundaries, monthly rollups, and future
 * application-number year prefixes default to `Asia/Karachi` (configurable
 * via `NEXT_PUBLIC_APP_TIMEZONE` or `APP_TIMEZONE`).
 */

export const DEFAULT_APP_TIMEZONE = "Asia/Karachi";

function resolveValidTimeZone(candidate: string | undefined): string {
  const value = (candidate || "").trim();
  if (!value) return DEFAULT_APP_TIMEZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date());
    return value;
  } catch {
    return DEFAULT_APP_TIMEZONE;
  }
}

export const APP_TIMEZONE: string = resolveValidTimeZone(
  (typeof process !== "undefined"
    ? process.env.NEXT_PUBLIC_APP_TIMEZONE || process.env.APP_TIMEZONE
    : undefined) || DEFAULT_APP_TIMEZONE
);

export const APP_TIMEZONE_LABEL: string =
  APP_TIMEZONE === "Asia/Karachi" ? "PKT" : APP_TIMEZONE;

export interface ZonedDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hour: number; // 0..23
  minute: number; // 0..59
  second: number; // 0..59
}

/** Extracts numeric calendar parts for an instant in the target IANA timezone. */
export function getDatePartsInTimeZone(
  date: Date = new Date(),
  timeZone: string = APP_TIMEZONE
): ZonedDateParts {
  const tz = resolveValidTimeZone(timeZone);
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const lookup = (type: Intl.DateTimeFormatPartTypes): number => {
    const raw = parts.find((p) => p.type === type)?.value || "0";
    const parsed = parseInt(raw, 10);
    return Number.isNaN(parsed) ? 0 : parsed;
  };

  const hourRaw = lookup("hour");
  return {
    year: lookup("year"),
    month: lookup("month"),
    day: lookup("day"),
    // Some ICU builds emit "24" for midnight when hour12: false
    hour: hourRaw === 24 ? 0 : hourRaw,
    minute: lookup("minute"),
    second: lookup("second"),
  };
}

/** Returns `YYYY-MM-DD` for "today" in the configured timezone. */
export function getTodayDateInTimeZone(
  timeZone: string = APP_TIMEZONE,
  now: Date = new Date()
): string {
  const { year, month, day } = getDatePartsInTimeZone(now, timeZone);
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Returns the 4-digit year in the configured timezone. */
export function getYearInTimeZone(
  date: Date = new Date(),
  timeZone: string = APP_TIMEZONE
): number {
  return getDatePartsInTimeZone(date, timeZone).year;
}

/**
 * Returns the week-start date (`YYYY-MM-DD`, Sunday start) in the configured timezone.
 */
export function getWeekStartDateInTimeZone(
  timeZone: string = APP_TIMEZONE,
  now: Date = new Date()
): string {
  const { year, month, day } = getDatePartsInTimeZone(now, timeZone);
  const utcMid = new Date(Date.UTC(year, month - 1, day));
  const dayOfWeek = utcMid.getUTCDay();
  utcMid.setUTCDate(utcMid.getUTCDate() - dayOfWeek);
  return utcMid.toISOString().slice(0, 10);
}

/**
 * Adds a whole number of days to a `YYYY-MM-DD` string without timezone drift.
 */
export function shiftDateYmd(ymd: string, deltaDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((ymd || "").trim());
  if (!match) return ymd;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

/**
 * Computes the exact UTC instant corresponding to midnight (`00:00:00.000`) of
 * `(year, month, day)` in an IANA timezone.
 */
function zonedMidnightToUtc(
  year: number,
  month: number,
  day: number,
  timeZone: string
): Date {
  const tz = resolveValidTimeZone(timeZone);
  const guess = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  const zoned = getDatePartsInTimeZone(guess, tz);
  const zonedAsUtcMs = Date.UTC(
    zoned.year,
    zoned.month - 1,
    zoned.day,
    zoned.hour,
    zoned.minute,
    zoned.second,
    0
  );
  const offsetMs = zonedAsUtcMs - guess.getTime();
  return new Date(guess.getTime() - offsetMs);
}

/**
 * Returns exact UTC ISO bounds `[startIso, endIso)` for the calendar month
 * containing `now` in the configured timezone.
 */
export function getCurrentMonthBoundsUtc(
  now: Date = new Date(),
  timeZone: string = APP_TIMEZONE
): { startIso: string; endIso: string; year: number; month: number } {
  const { year, month } = getDatePartsInTimeZone(now, timeZone);
  const start = zonedMidnightToUtc(year, month, 1, timeZone);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const end = zonedMidnightToUtc(nextYear, nextMonth, 1, timeZone);
  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    year,
    month,
  };
}

/** Formats a UTC timestamp in the configured timezone. Returns null if invalid. */
export function formatDateTimeInTz(
  value: string | null | undefined,
  timeZone: string = APP_TIMEZONE,
  options?: { includeTimeZone?: boolean }
): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  const tz = resolveValidTimeZone(timeZone);
  const formatted = parsed.toLocaleString("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  if (options?.includeTimeZone) {
    const label = tz === "Asia/Karachi" ? "PKT" : tz;
    return `${formatted} (${label})`;
  }
  return formatted;
}

/**
 * Formats a timestamp's date portion in the configured timezone.
 * If given a bare calendar date (`YYYY-MM-DD`), formats it without UTC day-shift.
 */
export function formatDateOnlyInTz(
  value: string | null | undefined,
  timeZone: string = APP_TIMEZONE
): string | null {
  if (!value) return null;
  const trimmed = String(value).trim();
  const bareMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (bareMatch) {
    const dt = new Date(Date.UTC(Number(bareMatch[1]), Number(bareMatch[2]) - 1, Number(bareMatch[3])));
    if (Number.isNaN(dt.getTime())) return null;
    return dt.toLocaleDateString("en-US", {
      timeZone: "UTC",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  const tz = resolveValidTimeZone(timeZone);
  return parsed.toLocaleDateString("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * Splits an HTML `<input type="datetime-local">` value (`YYYY-MM-DDTHH:mm`)
 * into separate date and time strings without shifting across UTC.
 */
export function splitLocalDateTimeInput(
  raw: string | null | undefined
): { date: string; time: string } | null {
  if (!raw) return null;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(raw.trim());
  if (!match) return null;
  return { date: match[1], time: match[2] };
}

/** Formats `YYYY-MM-DD` with optional weekday label without timezone drift. */
export function formatCalendarDate(
  ymd: string | null | undefined,
  includeWeekday = false
): string | null {
  if (!ymd) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd).trim());
  if (!match) return formatDateOnlyInTz(ymd);
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toLocaleDateString("en-US", {
    timeZone: "UTC",
    ...(includeWeekday ? { weekday: "short" as const } : {}),
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * Generates the expected `ITQ-YYYY-` prefix for future application numbers
 * using the configured timezone policy (`Asia/Karachi` by default).
 * Never alters existing application numbers.
 */
export function getApplicationNumberPrefix(
  date: Date = new Date(),
  timeZone: string = APP_TIMEZONE
): string {
  return `ITQ-${getYearInTimeZone(date, timeZone)}-`;
}
