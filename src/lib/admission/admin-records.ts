import { supabaseAdmin } from "@/lib/supabase-admin";
import { isValidUuid } from "@/lib/admission/auth-server";

export type AdmissionApplicationStatus =
  | "pending"
  | "under_review"
  | "approved"
  | "rejected"
  | "deferred";

export interface EducationRecord {
  id: string;
  application_id?: string;
  education_type: "general" | "islamic" | string;
  institution_name: string | null;
  degree_title: string | null;
  completion_year: number | null;
  details: string | null;
  created_at?: string;
}

export interface CourseSnapshot {
  id: string;
  title: string | null;
  slug: string | null;
  code: string | null;
  level: string | null;
}

export interface ApplicationRow {
  id: string;
  application_number: string | null;
  user_id: string | null;
  applicant_type: "student" | "teacher";
  full_name: string | null;
  email: string | null;
  phone: string | null;
  country_code: string | null;
  country: string | null;
  city: string | null;
  full_address: string | null;
  age: number | null;
  preferred_language: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_relation: string | null;
  course_id: string | null;
  course_slug: string | null;
  course_title_snapshot: string | null;
  preferred_timing: string | null;
  qualification: string | null;
  experience_years: string | number | null;
  specialization: string | null;
  languages_known: string[] | string | null;
  photo_path: string | null;
  cv_path: string | null;
  certificate_paths: string[] | null;
  message: string | null;
  student_record_id?: string | null;
  teacher_record_id?: string | null;
  admission_record_id?: string | null;
  status: AdmissionApplicationStatus;
  is_flagged: boolean;
  flag_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdmissionProfileRow {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  country_code: string | null;
  country: string | null;
  city: string | null;
  full_address: string | null;
  age: number | null;
  preferred_language: string | null;
  role: string | null;
  is_active: boolean | null;
  is_approved: boolean | null;
  avatar_path: string | null;
  legacy_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface EnrichedAdmissionData {
  /** Linked `applications.id` (UUID-matched only, never email-matched). */
  application_id: string | null;
  /** `applications.application_number` or null if no linked application exists. */
  admission_number: string | null;
  /** `applications.created_at` ONLY — NEVER substituted with student/teacher/registration created_at. */
  applied_at: string | null;
  /** `admission_profiles.created_at` if present, otherwise legacy record `created_at` if provided. */
  registration_date: string | null;
  /** `applications.reviewed_at` when status === 'approved', otherwise legacy `approved_at`. */
  approval_date: string | null;
  /** `applications.status` or null if no linked application exists. */
  application_status: AdmissionApplicationStatus | null;
  /** Last review timestamp from application or legacy registration. */
  reviewed_at: string | null;
  reviewed_by: string | null;
  admin_notes: string | null;
  is_flagged: boolean;
  flag_reason: string | null;

  /** Resolved course fields (live `courses` row -> snapshot -> slug -> null). */
  course_id: string | null;
  course_title: string | null;
  course_slug: string | null;
  course_code: string | null;
  course_level: string | null;
  preferred_timing: string | null;

  /** Personal & contact fields from linked application / profile / record. */
  country_code: string | null;
  city: string | null;
  full_address: string | null;
  preferred_language: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_relation: string | null;

  /** Teaching / background fields. */
  qualification: string | null;
  experience_years: string | null;
  specialization: string | null;
  languages_known: string[];

  /** Private storage object paths (served via short-lived signed URL endpoint). */
  photo_path: string | null;
  cv_path: string | null;
  certificate_paths: string[];

  /** Applicant notes & education split strictly by education_type. */
  message: string | null;
  education: EducationRecord[];
  general_education: EducationRecord[];
  islamic_education: EducationRecord[];

  /** Whether a verified UUID link to `applications` or `admission_profiles` exists. */
  has_application: boolean;
  has_admission_profile: boolean;
  profile_created_at: string | null;
}

export interface LegacyRecordBase {
  id: string;
  user_id?: string | null;
  email?: string | null;
  phone?: string | null;
  country?: string | null;
  city?: string | null;
  full_address?: string | null;
  age?: number | null;
  language?: string | null;
  preferred_language?: string | null;
  guardian_name?: string | null;
  guardian_phone?: string | null;
  guardian_relation?: string | null;
  course_id?: string | null;
  preferred_timing?: string | null;
  qualification?: string | null;
  qualifications?: string | null;
  experience_years?: string | number | null;
  specialization?: string | string[] | null;
  languages_known?: string[] | string | null;
  academic_details?: string | null;
  status?: string | null;
  approved_at?: string | null;
  approved_by?: string | null;
  reviewed_at?: string | null;
  reviewed_by?: string | null;
  admin_notes?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  enrolled_courses?: string[] | null;
  cv_url?: string | null;
  certification_url?: string | null;
  avatar_url?: string | null;
  bio?: string | null;
  [key: string]: unknown;
}

/**
 * Checks if a PostgREST / PostgreSQL error indicates a missing table or column
 * so pre-migration environments degrade gracefully without 500 errors.
 */
export function isMissingSchemaError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = String((err as { code?: unknown }).code || "");
  const message = String((err as { message?: unknown }).message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "42703" ||
    code === "PGRST205" ||
    code === "PGRST204" ||
    message.includes("does not exist") ||
    message.includes("could not find the table") ||
    message.includes("schema cache")
  );
}

/** Normalizes specialization values whether stored as TEXT or TEXT[]. */
export function normalizeSpecialization(
  value: string | string[] | null | undefined
): string | null {
  if (Array.isArray(value)) {
    const cleaned = value.map((v) => String(v || "").trim()).filter(Boolean);
    return cleaned.length > 0 ? cleaned.join(", ") : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

/** Normalizes string array fields (languages_known, certificate_paths, etc.). */
export function normalizeStringArray(
  value: string[] | string | null | undefined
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

function nonEmpty(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function splitEducation(rows: EducationRecord[]): {
  general: EducationRecord[];
  islamic: EducationRecord[];
} {
  const general: EducationRecord[] = [];
  const islamic: EducationRecord[] = [];
  for (const row of rows) {
    const type = String(row.education_type || "").trim().toLowerCase();
    if (type === "islamic") {
      islamic.push(row);
    } else {
      general.push(row);
    }
  }
  return { general, islamic };
}

function chunkUuids(values: Iterable<string>, maxChunk = 150): string[][] {
  const unique = Array.from(new Set(Array.from(values).filter((v) => isValidUuid(v))));
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += maxChunk) {
    chunks.push(unique.slice(i, i + maxChunk));
  }
  return chunks;
}

function pickLatestApplication(
  existing: ApplicationRow | undefined,
  candidate: ApplicationRow
): ApplicationRow {
  if (!existing) return candidate;
  const existingTime = Date.parse(existing.created_at || "") || 0;
  const candidateTime = Date.parse(candidate.created_at || "") || 0;
  return candidateTime >= existingTime ? candidate : existing;
}

export interface PureEnrichmentInput {
  record: LegacyRecordBase;
  applicantType: "student" | "teacher" | "any";
  profile?: AdmissionProfileRow | null;
  application?: ApplicationRow | null;
  education?: EducationRecord[];
  courseById: Map<string, CourseSnapshot>;
  courseBySlug?: Map<string, CourseSnapshot>;
}

/**
 * Pure, deterministic mapping helper that combines a legacy record with
 * UUID-verified `admission_profiles`, `applications`, `application_education`,
 * and `courses` rows.
 *
 * Guarantees:
 * - `applied_at` comes ONLY from `application.created_at` (never record.created_at).
 * - `admission_number` comes ONLY from `application.application_number`.
 * - `application_status` comes ONLY from `application.status`.
 * - `general_education` and `islamic_education` are strictly separated.
 */
export function buildEnrichedAdmissionData({
  record,
  profile = null,
  application = null,
  education = [],
  courseById,
  courseBySlug,
}: PureEnrichmentInput): EnrichedAdmissionData {
  const courseId =
    (application?.course_id && isValidUuid(application.course_id)
      ? application.course_id
      : null) ||
    (record.course_id && isValidUuid(record.course_id) ? record.course_id : null);

  const courseFromId = courseId ? courseById.get(courseId) || null : null;
  const courseFromSlug =
    !courseFromId && application?.course_slug && courseBySlug
      ? courseBySlug.get(application.course_slug.trim().toLowerCase()) || null
      : null;
  const course = courseFromId || courseFromSlug;

  const { general, islamic } = splitEducation(education);

  const resolvedApprovalDate =
    application && application.status === "approved" && application.reviewed_at
      ? application.reviewed_at
      : nonEmpty(record.approved_at) ||
        (record.status === "approved" ? nonEmpty(record.reviewed_at) : null);

  const rawExp =
    application?.experience_years ?? record.experience_years ?? null;
  const experienceYears =
    rawExp !== null && rawExp !== undefined && String(rawExp).trim() !== ""
      ? String(rawExp).trim()
      : null;

  const appLangs = normalizeStringArray(application?.languages_known);
  const recLangs = normalizeStringArray(record.languages_known);
  const languagesKnown = appLangs.length > 0 ? appLangs : recLangs;

  const appCerts = normalizeStringArray(application?.certificate_paths);

  return {
    application_id: application?.id || null,
    admission_number: nonEmpty(application?.application_number),
    // STRICT RULE: Never substitute student/teacher/registration created_at for applied_at.
    applied_at: nonEmpty(application?.created_at),
    registration_date: nonEmpty(profile?.created_at) || nonEmpty(record.created_at),
    approval_date: resolvedApprovalDate,
    application_status: application?.status || null,
    reviewed_at: nonEmpty(application?.reviewed_at) || nonEmpty(record.reviewed_at),
    reviewed_by: nonEmpty(application?.reviewed_by) || nonEmpty(record.reviewed_by),
    admin_notes: nonEmpty(application?.admin_notes) || nonEmpty(record.admin_notes),
    is_flagged: Boolean(application?.is_flagged),
    flag_reason: nonEmpty(application?.flag_reason),

    course_id: course?.id || courseId || null,
    course_title:
      nonEmpty(course?.title) ||
      nonEmpty(application?.course_title_snapshot) ||
      nonEmpty(application?.course_slug) ||
      null,
    course_slug: nonEmpty(course?.slug) || nonEmpty(application?.course_slug),
    course_code: nonEmpty(course?.code),
    course_level: nonEmpty(course?.level),
    preferred_timing:
      nonEmpty(application?.preferred_timing) || nonEmpty(record.preferred_timing),

    country_code: nonEmpty(application?.country_code) || nonEmpty(profile?.country_code),
    city:
      nonEmpty(application?.city) ||
      nonEmpty(profile?.city) ||
      nonEmpty(record.city),
    full_address:
      nonEmpty(application?.full_address) ||
      nonEmpty(profile?.full_address) ||
      nonEmpty(record.full_address),
    preferred_language:
      nonEmpty(application?.preferred_language) ||
      nonEmpty(profile?.preferred_language) ||
      nonEmpty(record.preferred_language) ||
      nonEmpty(record.language),
    guardian_name:
      nonEmpty(application?.guardian_name) || nonEmpty(record.guardian_name),
    guardian_phone:
      nonEmpty(application?.guardian_phone) || nonEmpty(record.guardian_phone),
    guardian_relation:
      nonEmpty(application?.guardian_relation) || nonEmpty(record.guardian_relation),

    qualification:
      nonEmpty(application?.qualification) ||
      nonEmpty(record.qualification) ||
      nonEmpty(record.qualifications),
    experience_years: experienceYears,
    specialization:
      normalizeSpecialization(application?.specialization) ||
      normalizeSpecialization(record.specialization),
    languages_known: languagesKnown,

    photo_path: nonEmpty(application?.photo_path) || nonEmpty(profile?.avatar_path),
    cv_path: nonEmpty(application?.cv_path),
    certificate_paths: appCerts,

    message: nonEmpty(application?.message),
    education,
    general_education: general,
    islamic_education: islamic,

    has_application: Boolean(application),
    has_admission_profile: Boolean(profile),
    profile_created_at: nonEmpty(profile?.created_at),
  };
}

/**
 * Fetches `courses` rows by UUIDs and optional slugs safely (tolerating missing
 * optional columns like `code` or `level`).
 */
export async function fetchCourseLookup(
  courseIds: Iterable<string>,
  courseSlugs: Iterable<string> = []
): Promise<{
  byId: Map<string, CourseSnapshot>;
  bySlug: Map<string, CourseSnapshot>;
}> {
  const byId = new Map<string, CourseSnapshot>();
  const bySlug = new Map<string, CourseSnapshot>();

  const idChunks = chunkUuids(courseIds);
  for (const chunk of idChunks) {
    let { data, error } = await supabaseAdmin
      .from("courses")
      .select("id, title, slug, code, level")
      .in("id", chunk);

    if (error && isMissingSchemaError(error)) {
      const fallback = await supabaseAdmin
        .from("courses")
        .select("id, title, slug")
        .in("id", chunk);
      data = (fallback.data || []).map((row) => ({
        ...row,
        code: null,
        level: null,
      }));
      error = fallback.error;
    }

    if (error) {
      if (!isMissingSchemaError(error)) {
        console.warn("[admin-records] course id lookup warning:", error.code || error.message);
      }
      continue;
    }

    for (const row of data || []) {
      const snap: CourseSnapshot = {
        id: row.id,
        title: row.title ?? null,
        slug: row.slug ?? null,
        code: (row as { code?: string | null }).code ?? null,
        level: (row as { level?: string | null }).level ?? null,
      };
      byId.set(row.id, snap);
      if (snap.slug) bySlug.set(snap.slug.trim().toLowerCase(), snap);
    }
  }

  const missingSlugs = Array.from(
    new Set(
      Array.from(courseSlugs)
        .map((s) => String(s || "").trim().toLowerCase())
        .filter((s) => s.length > 0 && !bySlug.has(s))
    )
  );

  if (missingSlugs.length > 0) {
    let { data, error } = await supabaseAdmin
      .from("courses")
      .select("id, title, slug, code, level")
      .in("slug", missingSlugs);

    if (error && isMissingSchemaError(error)) {
      const fallback = await supabaseAdmin
        .from("courses")
        .select("id, title, slug")
        .in("slug", missingSlugs);
      data = (fallback.data || []).map((row) => ({
        ...row,
        code: null,
        level: null,
      }));
      error = fallback.error;
    }

    if (!error) {
      for (const row of data || []) {
        const snap: CourseSnapshot = {
          id: row.id,
          title: row.title ?? null,
          slug: row.slug ?? null,
          code: (row as { code?: string | null }).code ?? null,
          level: (row as { level?: string | null }).level ?? null,
        };
        byId.set(row.id, snap);
        if (snap.slug) bySlug.set(snap.slug.trim().toLowerCase(), snap);
      }
    }
  }

  return { byId, bySlug };
}

/**
 * Bulk-enriches legacy `students`, `teachers`, or `registrations` records using
 * STRICTLY verified UUID relationships (`user_id` = `admission_profiles.id` =
 * `applications.user_id`, or `applications.student_record_id` /
 * `applications.teacher_record_id`). NEVER links records by email.
 */
export async function enrichLegacyRecords<T extends LegacyRecordBase>(
  records: T[],
  entityType: "student" | "teacher" | "registration"
): Promise<Array<T & { admission: EnrichedAdmissionData }>> {
  if (records.length === 0) return [];

  const recordIds = records.map((r) => r.id).filter((id) => isValidUuid(id));
  const userIds = records
    .map((r) => (typeof r.user_id === "string" ? r.user_id : ""))
    .filter((id) => isValidUuid(id));

  const profileById = new Map<string, AdmissionProfileRow>();
  const appByRecordId = new Map<string, ApplicationRow>();
  const appByUserId = new Map<string, ApplicationRow>();

  // 1. Fetch Auth-linked `admission_profiles` by exact UUID (`id = user_id`)
  for (const chunk of chunkUuids(userIds)) {
    const { data, error } = await supabaseAdmin
      .from("admission_profiles")
      .select(
        "id, email, full_name, phone, country_code, country, city, full_address, age, preferred_language, role, is_active, is_approved, avatar_path, legacy_user_id, created_at, updated_at"
      )
      .in("id", chunk);

    if (error) {
      if (!isMissingSchemaError(error)) {
        console.warn("[admin-records] admission_profiles lookup:", error.code || error.message);
      }
      break;
    }

    for (const row of (data || []) as AdmissionProfileRow[]) {
      profileById.set(row.id, row);
    }
  }

  // 2. Fetch `applications` by exact explicit record FK (`student_record_id` / `teacher_record_id`)
  let applicationsTableMissing = false;
  if (entityType === "student" || entityType === "teacher") {
    const fkColumn = entityType === "student" ? "student_record_id" : "teacher_record_id";
    for (const chunk of chunkUuids(recordIds)) {
      const { data, error } = await supabaseAdmin
        .from("applications")
        .select("*")
        .in(fkColumn, chunk)
        .eq("applicant_type", entityType)
        .order("created_at", { ascending: false });

      if (error) {
        if (isMissingSchemaError(error)) {
          applicationsTableMissing = true;
          break;
        }
        console.warn(`[admin-records] applications ${fkColumn} lookup:`, error.code || error.message);
        continue;
      }

      for (const row of (data || []) as ApplicationRow[]) {
        const refId =
          entityType === "student" ? row.student_record_id : row.teacher_record_id;
        if (refId) {
          appByRecordId.set(refId, pickLatestApplication(appByRecordId.get(refId), row));
        }
      }
    }
  }

  // 3. Fetch `applications` by exact Auth UUID (`applications.user_id = record.user_id`)
  if (!applicationsTableMissing) {
    for (const chunk of chunkUuids(userIds)) {
      let query = supabaseAdmin
        .from("applications")
        .select("*")
        .in("user_id", chunk)
        .order("created_at", { ascending: false });

      if (entityType === "student" || entityType === "teacher") {
        query = query.eq("applicant_type", entityType);
      }

      const { data, error } = await query;

      if (error) {
        if (isMissingSchemaError(error)) {
          applicationsTableMissing = true;
          break;
        }
        console.warn("[admin-records] applications user_id lookup:", error.code || error.message);
        continue;
      }

      for (const row of (data || []) as ApplicationRow[]) {
        if (row.user_id) {
          const mapKey =
            entityType === "registration"
              ? `${row.user_id}:${row.applicant_type}`
              : row.user_id;
          appByUserId.set(mapKey, pickLatestApplication(appByUserId.get(mapKey), row));
        }
      }
    }
  }

  // Collect matched application IDs & course references
  const matchedAppByRecord = new Map<string, ApplicationRow>();
  const matchedAppIds = new Set<string>();
  const courseIds = new Set<string>();
  const courseSlugs = new Set<string>();

  for (const rec of records) {
    if (rec.course_id && isValidUuid(rec.course_id)) {
      courseIds.add(rec.course_id);
    }

    let app = appByRecordId.get(rec.id) || null;
    if (!app && typeof rec.user_id === "string" && isValidUuid(rec.user_id)) {
      if (entityType === "registration") {
        const regType = String(rec.user_type || "").toLowerCase();
        if (regType === "student" || regType === "teacher") {
          app = appByUserId.get(`${rec.user_id}:${regType}`) || null;
        }
      } else {
        app = appByUserId.get(rec.user_id) || null;
      }
    }

    if (app) {
      matchedAppByRecord.set(rec.id, app);
      matchedAppIds.add(app.id);
      if (app.course_id && isValidUuid(app.course_id)) {
        courseIds.add(app.course_id);
      } else if (app.course_slug) {
        courseSlugs.add(app.course_slug);
      }
    }
  }

  // 4. Bulk-fetch `application_education` for matched applications
  const educationByAppId = new Map<string, EducationRecord[]>();
  for (const chunk of chunkUuids(matchedAppIds)) {
    const { data, error } = await supabaseAdmin
      .from("application_education")
      .select("id, application_id, education_type, institution_name, degree_title, completion_year, details, created_at")
      .in("application_id", chunk)
      .order("created_at", { ascending: true });

    if (error) {
      if (!isMissingSchemaError(error)) {
        console.warn("[admin-records] application_education lookup:", error.code || error.message);
      }
      break;
    }

    for (const row of (data || []) as EducationRecord[]) {
      if (!row.application_id) continue;
      const list = educationByAppId.get(row.application_id) || [];
      list.push(row);
      educationByAppId.set(row.application_id, list);
    }
  }

  // 5. Bulk-fetch live `courses` lookup
  const { byId: courseById, bySlug: courseBySlug } = await fetchCourseLookup(
    courseIds,
    courseSlugs
  );

  // 6. Merge strictly by verified UUID link
  return records.map((rec) => {
    const profile =
      typeof rec.user_id === "string" && isValidUuid(rec.user_id)
        ? profileById.get(rec.user_id) || null
        : null;
    const application = matchedAppByRecord.get(rec.id) || null;
    const education = application ? educationByAppId.get(application.id) || [] : [];

    const admission = buildEnrichedAdmissionData({
      record: rec,
      applicantType:
        entityType === "student" || entityType === "teacher" ? entityType : "any",
      profile,
      application,
      education,
      courseById,
      courseBySlug,
    });

    return {
      ...rec,
      // Keep teacher specialization always readable without crashing callers expecting array or string
      ...(entityType === "teacher"
        ? { specialization: admission.specialization ?? normalizeSpecialization(rec.specialization) }
        : {}),
      admission,
    };
  });
}

/**
 * Enriches a list of `applications` rows with live `courses`, `admission_profiles.created_at`
 * (registration date), and optionally `application_education` split into general/islamic.
 */
export async function enrichApplications(
  applications: ApplicationRow[],
  options: { includeEducation?: boolean } = {}
): Promise<
  Array<
    ApplicationRow & {
      course_title: string | null;
      course_code: string | null;
      course_level: string | null;
      registration_date: string | null;
      applied_at: string;
      approval_date: string | null;
      admission_number: string | null;
      education: EducationRecord[];
      general_education: EducationRecord[];
      islamic_education: EducationRecord[];
    }
  >
> {
  if (applications.length === 0) return [];

  const userIds = applications
    .map((a) => a.user_id || "")
    .filter((id) => isValidUuid(id));
  const courseIds = applications
    .map((a) => a.course_id || "")
    .filter((id) => isValidUuid(id));
  const courseSlugs = applications
    .map((a) => (!a.course_id && a.course_slug ? a.course_slug : ""))
    .filter(Boolean);
  const appIds = applications.map((a) => a.id).filter((id) => isValidUuid(id));

  const profileCreatedAtByUser = new Map<string, string>();
  for (const chunk of chunkUuids(userIds)) {
    const { data, error } = await supabaseAdmin
      .from("admission_profiles")
      .select("id, created_at")
      .in("id", chunk);

    if (error) {
      if (!isMissingSchemaError(error)) {
        console.warn("[admin-records] app profile lookup:", error.code || error.message);
      }
      break;
    }

    for (const row of data || []) {
      if (row.id && row.created_at) {
        profileCreatedAtByUser.set(row.id, row.created_at);
      }
    }
  }

  const educationByAppId = new Map<string, EducationRecord[]>();
  if (options.includeEducation !== false) {
    for (const chunk of chunkUuids(appIds)) {
      const { data, error } = await supabaseAdmin
        .from("application_education")
        .select("id, application_id, education_type, institution_name, degree_title, completion_year, details, created_at")
        .in("application_id", chunk)
        .order("created_at", { ascending: true });

      if (error) {
        if (!isMissingSchemaError(error)) {
          console.warn("[admin-records] app education lookup:", error.code || error.message);
        }
        break;
      }

      for (const row of (data || []) as EducationRecord[]) {
        if (!row.application_id) continue;
        const list = educationByAppId.get(row.application_id) || [];
        list.push(row);
        educationByAppId.set(row.application_id, list);
      }
    }
  }

  const { byId: courseById, bySlug: courseBySlug } = await fetchCourseLookup(
    courseIds,
    courseSlugs
  );

  return applications.map((app) => {
    const course =
      (app.course_id ? courseById.get(app.course_id) : null) ||
      (app.course_slug
        ? courseBySlug.get(app.course_slug.trim().toLowerCase())
        : null) ||
      null;
    const education = educationByAppId.get(app.id) || [];
    const { general, islamic } = splitEducation(education);

    return {
      ...app,
      course_title:
        nonEmpty(course?.title) ||
        nonEmpty(app.course_title_snapshot) ||
        nonEmpty(app.course_slug) ||
        null,
      course_code: nonEmpty(course?.code),
      course_level: nonEmpty(course?.level),
      registration_date:
        (app.user_id ? profileCreatedAtByUser.get(app.user_id) : null) || null,
      applied_at: app.created_at,
      approval_date:
        app.status === "approved" && app.reviewed_at ? app.reviewed_at : null,
      admission_number: nonEmpty(app.application_number),
      education,
      general_education: general,
      islamic_education: islamic,
    };
  });
}

/**
 * Helper to look up `user_id`s and explicit `student_record_id`/`teacher_record_id`s
 * matching a search term on `applications.application_number`. Used so admin table
 * searches can find students/teachers/registrations by their Admission Number.
 */
export async function findApplicationMatchesByNumber(
  safeSearchTerm: string,
  applicantType?: "student" | "teacher"
): Promise<{ userIds: string[]; studentIds: string[]; teacherIds: string[] }> {
  const result = {
    userIds: [] as string[],
    studentIds: [] as string[],
    teacherIds: [] as string[],
  };
  if (!safeSearchTerm) return result;

  let query = supabaseAdmin
    .from("applications")
    .select("user_id, student_record_id, teacher_record_id")
    .ilike("application_number", `%${safeSearchTerm}%`)
    .limit(100);

  if (applicantType) {
    query = query.eq("applicant_type", applicantType);
  }

  const { data, error } = await query;
  if (error) return result;

  for (const row of data || []) {
    if (row.user_id && isValidUuid(row.user_id)) result.userIds.push(row.user_id);
    if (row.student_record_id && isValidUuid(row.student_record_id)) {
      result.studentIds.push(row.student_record_id);
    }
    if (row.teacher_record_id && isValidUuid(row.teacher_record_id)) {
      result.teacherIds.push(row.teacher_record_id);
    }
  }
  return result;
}

export interface ApplicationGlobalStats {
  total: number;
  pending: number;
  under_review: number;
  approved: number;
  rejected: number;
  deferred: number;
  student: number;
  teacher: number;
  schemaReady: boolean;
}

/**
 * Returns authoritative global counts across `public.applications`, independent
 * of pagination or active UI filters. Gracefully returns zeros with
 * `schemaReady: false` if the migration has not yet been applied.
 */
export async function getGlobalApplicationStats(): Promise<ApplicationGlobalStats> {
  const empty: ApplicationGlobalStats = {
    total: 0,
    pending: 0,
    under_review: 0,
    approved: 0,
    rejected: 0,
    deferred: 0,
    student: 0,
    teacher: 0,
    schemaReady: false,
  };

  try {
    const countQuery = async (col?: string, val?: string) => {
      let q = supabaseAdmin
        .from("applications")
        .select("id", { count: "exact", head: true });
      if (col && val) q = q.eq(col, val);
      const { count, error } = await q;
      if (error) {
        if (isMissingSchemaError(error)) return { count: 0, missing: true };
        throw error;
      }
      return { count: count || 0, missing: false };
    };

    const totalRes = await countQuery();
    if (totalRes.missing) return empty;

    const [
      pendingRes,
      underReviewRes,
      approvedRes,
      rejectedRes,
      deferredRes,
      studentRes,
      teacherRes,
    ] = await Promise.all([
      countQuery("status", "pending"),
      countQuery("status", "under_review"),
      countQuery("status", "approved"),
      countQuery("status", "rejected"),
      countQuery("status", "deferred"),
      countQuery("applicant_type", "student"),
      countQuery("applicant_type", "teacher"),
    ]);

    return {
      total: totalRes.count,
      pending: pendingRes.count,
      under_review: underReviewRes.count,
      approved: approvedRes.count,
      rejected: rejectedRes.count,
      deferred: deferredRes.count,
      student: studentRes.count,
      teacher: teacherRes.count,
      schemaReady: true,
    };
  } catch (err) {
    console.warn("[admin-records] getGlobalApplicationStats warning:", err);
    return empty;
  }
}

export interface EntityGlobalStats {
  total: number;
  active: number;
  pending: number;
  approved: number;
  rejected: number;
  inactive: number;
  suspended: number;
  under_review?: number;
  deferred?: number;
  students?: number;
  teachers?: number;
}

/**
 * Returns authoritative global counts by status for `students`, `teachers`,
 * `admissions`, or `registrations`, independent of pagination/filters.
 */
export async function getGlobalEntityStats(
  table: "students" | "teachers" | "registrations" | "admissions"
): Promise<EntityGlobalStats> {
  const empty: EntityGlobalStats = {
    total: 0,
    active: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    inactive: 0,
    suspended: 0,
  };

  try {
    const countBy = async (col?: string, val?: string) => {
      let q = supabaseAdmin.from(table).select("id", { count: "exact", head: true });
      if (col && val) q = q.eq(col, val);
      const { count, error } = await q;
      if (error) {
        if (isMissingSchemaError(error)) return { count: 0, missing: true };
        return { count: 0, missing: false };
      }
      return { count: count || 0, missing: false };
    };

    const totalRes = await countBy();
    if (totalRes.missing) return empty;

    const [activeRes, pendingRes, approvedRes, rejectedRes, inactiveRes, suspendedRes] =
      await Promise.all([
        countBy("status", "active"),
        countBy("status", "pending"),
        countBy("status", "approved"),
        countBy("status", "rejected"),
        countBy("status", "inactive"),
        countBy("status", "suspended"),
      ]);

    const result: EntityGlobalStats = {
      total: totalRes.count,
      active: activeRes.count,
      pending: pendingRes.count,
      approved: approvedRes.count,
      rejected: rejectedRes.count,
      inactive: inactiveRes.count,
      suspended: suspendedRes.count,
    };

    if (table === "registrations") {
      const [studentsRes, teachersRes, underReviewRes, deferredRes] = await Promise.all([
        countBy("user_type", "student"),
        countBy("user_type", "teacher"),
        countBy("status", "under_review"),
        countBy("status", "deferred"),
      ]);
      result.students = studentsRes.count;
      result.teachers = teachersRes.count;
      result.under_review = underReviewRes.count;
      result.deferred = deferredRes.count;
    }

    if (table === "admissions") {
      const [underReviewRes, deferredRes] = await Promise.all([
        countBy("status", "under_review"),
        countBy("status", "deferred"),
      ]);
      result.under_review = underReviewRes.count;
      result.deferred = deferredRes.count;
    }

    return result;
  } catch (err) {
    console.warn(`[admin-records] getGlobalEntityStats(${table}) warning:`, err);
    return empty;
  }
}

export interface PaymentSummaryStats {
  totalCount: number;
  paidCount: number;
  pendingCount: number;
  failedCount: number;
  refundedCount: number;
  totalRevenue: number;
  monthlyRevenue: number;
  pendingAmount: number;
}

/**
 * Computes authoritative global payment totals and monthly revenue using exact
 * UTC boundaries for the current month in `monthBounds`.
 */
export async function getPaymentSummaryStats(monthBounds: {
  startIso: string;
  endIso: string;
}): Promise<PaymentSummaryStats> {
  const empty: PaymentSummaryStats = {
    totalCount: 0,
    paidCount: 0,
    pendingCount: 0,
    failedCount: 0,
    refundedCount: 0,
    totalRevenue: 0,
    monthlyRevenue: 0,
    pendingAmount: 0,
  };

  try {
    const { data, error } = await supabaseAdmin
      .from("payments")
      .select("amount, status, paid_at, created_at");

    if (error) {
      if (!isMissingSchemaError(error)) {
        console.warn("[admin-records] getPaymentSummaryStats warning:", error.code || error.message);
      }
      return empty;
    }

    const startMs = Date.parse(monthBounds.startIso);
    const endMs = Date.parse(monthBounds.endIso);

    const summary = { ...empty };
    for (const row of data || []) {
      const amount = Number(row.amount);
      const safeAmount = Number.isFinite(amount) ? amount : 0;
      const status = String(row.status || "").toLowerCase();
      summary.totalCount += 1;

      if (status === "paid" || status === "completed") {
        summary.paidCount += 1;
        summary.totalRevenue += safeAmount;
        const paidTs = Date.parse(String(row.paid_at || row.created_at || ""));
        if (!Number.isNaN(paidTs) && paidTs >= startMs && paidTs < endMs) {
          summary.monthlyRevenue += safeAmount;
        }
      } else if (status === "pending") {
        summary.pendingCount += 1;
        summary.pendingAmount += safeAmount;
      } else if (status === "failed") {
        summary.failedCount += 1;
      } else if (status === "refunded") {
        summary.refundedCount += 1;
      }
    }

    summary.totalRevenue = Math.round(summary.totalRevenue * 100) / 100;
    summary.monthlyRevenue = Math.round(summary.monthlyRevenue * 100) / 100;
    summary.pendingAmount = Math.round(summary.pendingAmount * 100) / 100;
    return summary;
  } catch (err) {
    console.warn("[admin-records] getPaymentSummaryStats unexpected:", err);
    return empty;
  }
}

/**
 * Pure helper to compute application/entity summary counts from a row list
 * (useful for unit tests and pre-aggregated reporting).
 */
export function computeApplicationStatsFromRows(
  rows: Array<{ status?: string | null; applicant_type?: string | null }>
): Omit<ApplicationGlobalStats, "schemaReady"> {
  const stats = {
    total: 0,
    pending: 0,
    under_review: 0,
    approved: 0,
    rejected: 0,
    deferred: 0,
    student: 0,
    teacher: 0,
  };
  for (const row of rows) {
    stats.total += 1;
    const status = String(row.status || "").toLowerCase();
    if (status === "pending") stats.pending += 1;
    else if (status === "under_review") stats.under_review += 1;
    else if (status === "approved") stats.approved += 1;
    else if (status === "rejected") stats.rejected += 1;
    else if (status === "deferred") stats.deferred += 1;

    const type = String(row.applicant_type || "").toLowerCase();
    if (type === "student") stats.student += 1;
    else if (type === "teacher") stats.teacher += 1;
  }
  return stats;
}

