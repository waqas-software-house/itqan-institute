import {
  APP_TIMEZONE,
  APP_TIMEZONE_LABEL,
  formatCalendarDate,
  formatDateOnlyInTz,
  formatDateTimeInTz,
  getTodayDateInTimeZone,
  shiftDateYmd,
  splitLocalDateTimeInput,
} from "@/lib/timezone";

export {
  APP_TIMEZONE,
  APP_TIMEZONE_LABEL,
  formatCalendarDate,
  getTodayDateInTimeZone,
  shiftDateYmd,
  splitLocalDateTimeInput,
};

export const NOT_PROVIDED = "Not provided";

export interface ClientEducationRecord {
  id?: string;
  application_id?: string;
  education_type?: string | null;
  institution_name?: string | null;
  degree_title?: string | null;
  completion_year?: number | null;
  details?: string | null;
}

export interface ClientAdmissionData {
  application_id: string | null;
  admission_number: string | null;
  applied_at: string | null;
  registration_date: string | null;
  approval_date: string | null;
  application_status:
    | "pending"
    | "under_review"
    | "approved"
    | "rejected"
    | "deferred"
    | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
  admin_notes: string | null;
  is_flagged: boolean;
  flag_reason: string | null;
  course_id: string | null;
  course_title: string | null;
  course_slug: string | null;
  course_code: string | null;
  course_level: string | null;
  preferred_timing: string | null;
  country_code: string | null;
  city: string | null;
  full_address: string | null;
  preferred_language: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_relation: string | null;
  qualification: string | null;
  experience_years: string | null;
  specialization: string | null;
  languages_known: string[];
  photo_path: string | null;
  cv_path: string | null;
  certificate_paths: string[];
  message: string | null;
  education: ClientEducationRecord[];
  general_education: ClientEducationRecord[];
  islamic_education: ClientEducationRecord[];
  has_application: boolean;
  has_admission_profile: boolean;
  profile_created_at: string | null;
}

export function displayValue(
  value: string | number | null | undefined
): string {
  if (value === null || value === undefined) return NOT_PROVIDED;
  const text = String(value).trim();
  return text.length > 0 ? text : NOT_PROVIDED;
}

export function formatDateTime(
  value: string | null | undefined,
  options?: { includeTimeZone?: boolean }
): string {
  return formatDateTimeInTz(value, APP_TIMEZONE, options) || NOT_PROVIDED;
}

export function formatDateOnly(value: string | null | undefined): string {
  return formatDateOnlyInTz(value, APP_TIMEZONE) || NOT_PROVIDED;
}

export function formatScheduledDate(
  ymd: string | null | undefined,
  includeWeekday = false
): string {
  return formatCalendarDate(ymd, includeWeekday) || NOT_PROVIDED;
}

const LANGUAGE_MAP: Record<string, string> = {
  en: "English",
  english: "English",
  ar: "Arabic",
  arabic: "Arabic",
  ur: "Urdu",
  urdu: "Urdu",
};

export function formatLanguageLabel(value: string | null | undefined): string {
  if (!value || !value.trim()) return NOT_PROVIDED;
  const key = value.trim().toLowerCase();
  return LANGUAGE_MAP[key] || value.trim();
}

export function normalizeSpecList(
  value: string | string[] | null | undefined
): string[] {
  if (Array.isArray(value)) {
    return value.map((v) => String(v || "").trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

export function formatSpecText(
  value: string | string[] | null | undefined
): string {
  const list = normalizeSpecList(value);
  return list.length > 0 ? list.join(", ") : NOT_PROVIDED;
}

export function formatPhone(
  countryCode: string | null | undefined,
  phone: string | null | undefined
): string {
  const p = (phone || "").trim();
  if (!p) return NOT_PROVIDED;
  const cc = (countryCode || "").trim();
  if (cc && !p.startsWith(cc) && !p.startsWith("+")) {
    return `${cc} ${p}`;
  }
  return p;
}

export function formatAge(age: number | string | null | undefined): string {
  if (age === null || age === undefined || String(age).trim() === "") {
    return NOT_PROVIDED;
  }
  const num = Number(age);
  if (Number.isNaN(num) || num <= 0) return NOT_PROVIDED;
  return `${num} years`;
}

export function formatExperience(
  value: number | string | null | undefined
): string {
  if (value === null || value === undefined || String(value).trim() === "") {
    return NOT_PROVIDED;
  }
  const text = String(value).trim();
  if (/year/i.test(text)) return text;
  return `${text} years`;
}
