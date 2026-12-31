import { NextResponse } from "next/server";
import net from "node:net";
import { supabaseAdmin } from "@/lib/supabase-admin";
import {
  admissionSubmitSchema,
  isFileOwnedByDraft,
  normalizeDraftId,
  verifyTurnstileToken,
} from "@/lib/admission/validation";
import { checkRateLimit, getClientIp } from "@/lib/admission/rate-limit";
import { isSupabaseConfigured, isValidUuid } from "@/lib/admission/auth-server";

export const dynamic = "force-dynamic";

type SubmitStage =
  | "rate_limit"
  | "config_check"
  | "parse_body"
  | "validation"
  | "captcha"
  | "idempotency_check"
  | "course_lookup"
  | "file_verification"
  | "account_creation"
  | "profile_save"
  | "application_save"
  | "education_save"
  | "rollback"
  | "unexpected";

export type AdmissionErrorCode =
  | "RATE_LIMITED"
  | "SERVICE_UNAVAILABLE"
  | "INVALID_JSON"
  | "VALIDATION_ERROR"
  | "CAPTCHA_FAILED"
  | "INVALID_COURSE"
  | "INVALID_FILE_REFERENCE"
  | "STORAGE_UNAVAILABLE"
  | "EMAIL_EXISTS"
  | "AUTH_VALIDATION_ERROR"
  | "AUTH_CREATE_FAILED"
  | "DATABASE_SCHEMA_OUTDATED"
  | "PROFILE_SAVE_FAILED"
  | "APPLICATION_SAVE_FAILED"
  | "EDUCATION_SAVE_FAILED"
  | "UNEXPECTED_ERROR";

const SCHEMA_ERROR_CODES = new Set([
  "42P01", // undefined_table
  "42703", // undefined_column
  "42883", // undefined_function
  "PGRST204", // PostgREST column not found in schema cache
  "PGRST205", // PostgREST table not found in schema cache
]);

const VALIDATION_PG_CODES = new Set([
  "22P02", // invalid_text_representation
  "23514", // check_violation
  "22001", // string_data_right_truncation
]);

function extractErrorCode(err: unknown): string {
  if (!err || typeof err !== "object") return "UNKNOWN";
  const record = err as { code?: unknown; status?: unknown; name?: unknown };
  if (typeof record.code === "string" && record.code.trim()) {
    return record.code.trim().slice(0, 64);
  }
  if (typeof record.status === "number") {
    return `HTTP_${record.status}`;
  }
  if (typeof record.name === "string" && record.name.trim()) {
    return record.name.trim().slice(0, 64);
  }
  return "UNKNOWN";
}

/**
 * Structured, PII-free server logger.
 * NEVER logs passwords, API keys, tokens, emails, names, phones, IPs, or raw row messages.
 */
function logStageError(stage: SubmitStage, code: string) {
  console.error(
    JSON.stringify({
      scope: "admissions.submit",
      stage,
      code,
    })
  );
}

function errorResponse(
  status: number,
  code: AdmissionErrorCode,
  error: string,
  extra?: {
    fieldErrors?: Record<string, string>;
    headers?: Record<string, string>;
  }
) {
  return NextResponse.json(
    {
      error,
      code,
      ...(extra?.fieldErrors ? { fieldErrors: extra.fieldErrors } : {}),
    },
    { status, headers: extra?.headers }
  );
}

function isSchemaError(code: string): boolean {
  return SCHEMA_ERROR_CODES.has(code);
}

async function verifyUploadedFileExists(
  bucket: "admission-photos" | "admission-documents",
  objectPath: string
): Promise<{ ok: true } | { ok: false; reason: "missing" | "storage_error"; code: string }> {
  const lastSlash = objectPath.lastIndexOf("/");
  const folder = lastSlash >= 0 ? objectPath.slice(0, lastSlash) : "";
  const filename = lastSlash >= 0 ? objectPath.slice(lastSlash + 1) : objectPath;

  if (!filename) {
    return { ok: false, reason: "missing", code: "EMPTY_FILENAME" };
  }

  const { data, error } = await supabaseAdmin.storage
    .from(bucket)
    .list(folder, { limit: 100, search: filename });

  if (error) {
    return {
      ok: false,
      reason: "storage_error",
      code: extractErrorCode(error),
    };
  }

  const found = (data || []).some((item) => item.name === filename);
  return found
    ? { ok: true }
    : { ok: false, reason: "missing", code: "OBJECT_NOT_FOUND" };
}

async function rollbackPartialSubmission(
  userId: string,
  idempotencyKey: string,
  options?: { applicationId?: string }
) {
  if (options?.applicationId) {
    try {
      const { error } = await supabaseAdmin
        .from("application_education")
        .delete()
        .eq("application_id", options.applicationId)
        .eq("user_id", userId);
      if (error) {
        logStageError("rollback", `EDU_${extractErrorCode(error)}`);
      }
    } catch (err) {
      logStageError("rollback", `EDU_${extractErrorCode(err)}`);
    }
  }

  try {
    const { error } = await supabaseAdmin
      .from("applications")
      .delete()
      .eq("user_id", userId)
      .eq("idempotency_key", idempotencyKey);
    if (error) {
      logStageError("rollback", `APP_${extractErrorCode(error)}`);
    }
  } catch (err) {
    logStageError("rollback", `APP_${extractErrorCode(err)}`);
  }

  try {
    const { error } = await supabaseAdmin
      .from("admission_profiles")
      .delete()
      .eq("id", userId);
    if (error) {
      logStageError("rollback", `PROFILE_${extractErrorCode(error)}`);
    }
  } catch (err) {
    logStageError("rollback", `PROFILE_${extractErrorCode(err)}`);
  }

  try {
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (error) {
      logStageError("rollback", `AUTH_${extractErrorCode(error)}`);
    }
  } catch (err) {
    logStageError("rollback", `AUTH_${extractErrorCode(err)}`);
  }
}

export async function POST(request: Request) {
  const rawIp = getClientIp(request);
  const safeIp = net.isIP(rawIp) !== 0 ? rawIp : null;

  try {
    // 1. IP rate limiting (max 8 submissions per 15 minutes per IP)
    try {
      const ipLimit = await checkRateLimit(`submit:ip:${rawIp}`, 8, 15 * 60);
      if (!ipLimit.allowed) {
        return errorResponse(
          429,
          "RATE_LIMITED",
          "Too many submission attempts. Please try again in a few minutes.",
          { headers: { "Retry-After": String(ipLimit.retryAfterSeconds) } }
        );
      }
    } catch (err) {
      logStageError("rate_limit", extractErrorCode(err));
    }

    // 2. Environment configuration check
    if (!isSupabaseConfigured()) {
      logStageError("config_check", "SUPABASE_NOT_CONFIGURED");
      return errorResponse(
        503,
        "SERVICE_UNAVAILABLE",
        "Admission service is temporarily unavailable."
      );
    }

    // 3. Parse request JSON safely
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return errorResponse(400, "INVALID_JSON", "Invalid request body.");
    }

    // 4. Server-side Zod validation
    const parsed = admissionSubmitSchema.safeParse(rawBody);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "form";
        if (!fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      }
      logStageError("validation", "ZOD_INVALID");
      return errorResponse(
        400,
        "VALIDATION_ERROR",
        "Please check the highlighted fields.",
        { fieldErrors }
      );
    }

    const input = parsed.data;

    // 5. Per-email rate limit (max 4 per hour)
    try {
      const emailLimit = await checkRateLimit(`submit:email:${input.email}`, 4, 60 * 60);
      if (!emailLimit.allowed) {
        return errorResponse(
          429,
          "RATE_LIMITED",
          "Too many attempts for this email. Please try again later.",
          { headers: { "Retry-After": String(emailLimit.retryAfterSeconds) } }
        );
      }
    } catch (err) {
      logStageError("rate_limit", extractErrorCode(err));
    }

    // 6. CAPTCHA verification (when TURNSTILE_SECRET_KEY is set)
    try {
      const captchaResult = await verifyTurnstileToken(input.captchaToken, rawIp);
      if (!captchaResult.success) {
        logStageError("captcha", "TURNSTILE_REJECTED");
        return errorResponse(
          400,
          "CAPTCHA_FAILED",
          captchaResult.error || "Verification check failed."
        );
      }
    } catch (err) {
      logStageError("captcha", extractErrorCode(err));
      return errorResponse(
        500,
        "UNEXPECTED_ERROR",
        "Verification service encountered an error. Please retry."
      );
    }

    // 7. Idempotency check BEFORE creating Auth user (also catches unapplied migrations early)
    try {
      const { data: existingApp, error: existingAppError } = await supabaseAdmin
        .from("applications")
        .select("application_number, status, applicant_type, email, created_at")
        .eq("idempotency_key", input.idempotencyKey)
        .maybeSingle();

      if (existingAppError) {
        const code = extractErrorCode(existingAppError);
        logStageError("idempotency_check", code);
        if (isSchemaError(code)) {
          return errorResponse(
            500,
            "DATABASE_SCHEMA_OUTDATED",
            "The admission database is not ready yet. Please contact support."
          );
        }
        return errorResponse(
          500,
          "UNEXPECTED_ERROR",
          "We could not check your application status. Please retry."
        );
      }

      if (existingApp) {
        return NextResponse.json({
          success: true,
          duplicatePrevented: true,
          application: {
            applicationNumber: existingApp.application_number,
            status: existingApp.status,
            applicantType: existingApp.applicant_type,
            email: existingApp.email,
            submittedAt: existingApp.created_at,
          },
        });
      }
    } catch (err) {
      logStageError("idempotency_check", extractErrorCode(err));
      return errorResponse(
        500,
        "UNEXPECTED_ERROR",
        "We could not check your application status. Please retry."
      );
    }

    // 8. Course lookup (students only)
    let resolvedCourseId: string | null = null;
    let resolvedCourseSlug: string | null = null;
    let resolvedCourseTitle: string | null = null;

    if (input.applicantType === "student" && input.courseId) {
      try {
        const courseQuery = isValidUuid(input.courseId)
          ? supabaseAdmin
              .from("courses")
              .select("id, slug, title")
              .eq("id", input.courseId)
              .maybeSingle()
          : supabaseAdmin
              .from("courses")
              .select("id, slug, title")
              .eq("slug", input.courseId)
              .maybeSingle();

        const { data: courseRow, error: courseError } = await courseQuery;

        if (courseError) {
          const code = extractErrorCode(courseError);
          logStageError("course_lookup", code);
          return errorResponse(
            500,
            isSchemaError(code) ? "DATABASE_SCHEMA_OUTDATED" : "UNEXPECTED_ERROR",
            "Could not verify the selected course right now. Please retry."
          );
        }

        if (!courseRow) {
          return errorResponse(
            400,
            "INVALID_COURSE",
            "Please select a valid course.",
            { fieldErrors: { courseId: "Selected course was not found." } }
          );
        }

        resolvedCourseId = courseRow.id;
        resolvedCourseSlug = courseRow.slug;
        resolvedCourseTitle = courseRow.title;
      } catch (err) {
        logStageError("course_lookup", extractErrorCode(err));
        return errorResponse(
          500,
          "UNEXPECTED_ERROR",
          "Could not verify the selected course right now. Please retry."
        );
      }
    }

    // 9. Verify optional uploaded file paths belong strictly to THIS draft and exist in private buckets
    const safeDraftId = normalizeDraftId(input.idempotencyKey);
    const filesToCheck: Array<{
      bucket: "admission-photos" | "admission-documents";
      path: string;
      field: string;
      kind: "photo" | "document";
    }> = [];

    if (input.photoPath) {
      filesToCheck.push({
        bucket: "admission-photos",
        path: input.photoPath,
        field: "photoPath",
        kind: "photo",
      });
    }
    if (input.applicantType === "teacher" && input.cvPath) {
      filesToCheck.push({
        bucket: "admission-documents",
        path: input.cvPath,
        field: "cvPath",
        kind: "document",
      });
    }
    for (const certPath of (input.certificatePaths || []).filter(Boolean)) {
      filesToCheck.push({
        bucket: "admission-documents",
        path: certPath,
        field: "certificatePaths",
        kind: "document",
      });
    }

    if (filesToCheck.length > 0) {
      if (!safeDraftId) {
        logStageError("file_verification", "INVALID_DRAFT_ID");
        return errorResponse(
          400,
          "INVALID_FILE_REFERENCE",
          "Invalid application draft reference for uploaded files. Please re-upload your files."
        );
      }

      for (const item of filesToCheck) {
        if (!isFileOwnedByDraft(item.path, safeDraftId, item.kind)) {
          logStageError("file_verification", "DRAFT_OWNERSHIP_MISMATCH");
          return errorResponse(
            400,
            "INVALID_FILE_REFERENCE",
            "One of your uploaded files does not match this application draft. Please re-upload it."
          );
        }
      }

      try {
        for (const item of filesToCheck) {
          const check = await verifyUploadedFileExists(item.bucket, item.path);
          if (!check.ok) {
            logStageError("file_verification", check.code);
            if (check.reason === "storage_error") {
              return errorResponse(
                503,
                "STORAGE_UNAVAILABLE",
                "Uploaded file verification is temporarily unavailable. Please retry."
              );
            }
            return errorResponse(
              400,
              "INVALID_FILE_REFERENCE",
              "One of your uploaded files could not be found. Please re-upload it."
            );
          }
        }
      } catch (err) {
        logStageError("file_verification", extractErrorCode(err));
        return errorResponse(
          503,
          "STORAGE_UNAVAILABLE",
          "Uploaded file verification is temporarily unavailable. Please retry."
        );
      }
    }

    // 10. Create Supabase Auth account (passwords are NEVER stored in app tables)
    let userId: string;
    try {
      const { data: authData, error: authError } =
        await supabaseAdmin.auth.admin.createUser({
          email: input.email,
          password: input.password,
          email_confirm: false,
          user_metadata: {
            full_name: input.fullName,
            applicant_type: input.applicantType,
            preferred_language: input.preferredLanguage,
          },
        });

      if (authError || !authData?.user) {
        const authCode = extractErrorCode(authError);
        const msg = (authError?.message || "").toLowerCase();
        const isDuplicate =
          authCode === "email_exists" ||
          authCode === "user_already_exists" ||
          msg.includes("already") ||
          msg.includes("registered") ||
          msg.includes("exists");

        if (isDuplicate) {
          // Handle race/retry: if an application with this idempotency key already completed, resume it
          const { data: racedApp } = await supabaseAdmin
            .from("applications")
            .select("application_number, status, applicant_type, email, created_at")
            .eq("idempotency_key", input.idempotencyKey)
            .maybeSingle();

          if (
            racedApp &&
            typeof racedApp.email === "string" &&
            racedApp.email.toLowerCase() === input.email
          ) {
            return NextResponse.json({
              success: true,
              duplicatePrevented: true,
              application: {
                applicationNumber: racedApp.application_number,
                status: racedApp.status,
                applicantType: racedApp.applicant_type,
                email: racedApp.email,
                submittedAt: racedApp.created_at,
              },
            });
          }

          logStageError("account_creation", "EMAIL_EXISTS");
          return errorResponse(
            409,
            "EMAIL_EXISTS",
            "An account with this email already exists. Please sign in or use a different email.",
            { fieldErrors: { email: "This email is already registered." } }
          );
        }

        const isAuthValidation =
          authCode === "weak_password" ||
          authCode === "validation_failed" ||
          authCode === "email_address_invalid" ||
          msg.includes("password") ||
          msg.includes("invalid email");

        logStageError("account_creation", authCode);

        if (isAuthValidation) {
          return errorResponse(
            400,
            "AUTH_VALIDATION_ERROR",
            "Please check your email and password format and try again."
          );
        }

        return errorResponse(
          500,
          "AUTH_CREATE_FAILED",
          "Could not create your account right now. Please retry."
        );
      }

      userId = authData.user.id;
    } catch (err) {
      logStageError("account_creation", extractErrorCode(err));
      return errorResponse(
        500,
        "AUTH_CREATE_FAILED",
        "Could not create your account right now. Please retry."
      );
    }

    const serverNow = new Date().toISOString();
    const combinedPhone = input.phone.startsWith("+")
      ? input.phone
      : `${input.countryCode} ${input.phone}`.trim();
    const serverRole = input.applicantType === "teacher" ? "teacher" : "student";

    // 11. Upsert Auth-linked admission profile row (leaves legacy `profiles` untouched; NEVER stores password)
    try {
      const { error: profileError } = await supabaseAdmin
        .from("admission_profiles")
        .upsert(
          {
            id: userId,
            email: input.email,
            full_name: input.fullName,
            phone: combinedPhone,
            country_code: input.countryCode,
            country: input.country,
            city: input.city || null,
            full_address: input.fullAddress || null,
            age: input.age,
            preferred_language: input.preferredLanguage,
            role: serverRole,
            is_active: true,
            is_approved: false,
            avatar_path: input.photoPath || null,
            created_at: serverNow,
            updated_at: serverNow,
          },
          { onConflict: "id" }
        );

      if (profileError) {
        const code = extractErrorCode(profileError);
        logStageError("profile_save", code);
        await rollbackPartialSubmission(userId, input.idempotencyKey);

        if (code === "23505") {
          return errorResponse(
            409,
            "EMAIL_EXISTS",
            "An account with this email already exists. Please sign in or use a different email.",
            { fieldErrors: { email: "This email is already registered." } }
          );
        }
        if (VALIDATION_PG_CODES.has(code)) {
          return errorResponse(
            400,
            "VALIDATION_ERROR",
            "Please check the highlighted fields and try again."
          );
        }
        return errorResponse(
          500,
          isSchemaError(code) ? "DATABASE_SCHEMA_OUTDATED" : "PROFILE_SAVE_FAILED",
          "We could not save your profile. Your draft is safe — please retry."
        );
      }
    } catch (err) {
      logStageError("profile_save", extractErrorCode(err));
      await rollbackPartialSubmission(userId, input.idempotencyKey);
      return errorResponse(
        500,
        "PROFILE_SAVE_FAILED",
        "We could not save your profile. Your draft is safe — please retry."
      );
    }

    // 12. Insert unified application row (server sets status='pending' and created_at)
    let appRow: {
      id: string;
      application_number: string;
      status: string;
      applicant_type: string;
      email: string;
      created_at: string;
    };

    try {
      const { data: insertedApp, error: appError } = await supabaseAdmin
        .from("applications")
        .insert({
          idempotency_key: input.idempotencyKey,
          user_id: userId,
          applicant_type: serverRole,
          full_name: input.fullName,
          email: input.email,
          phone: combinedPhone,
          country_code: input.countryCode,
          country: input.country,
          city: input.city || null,
          full_address: input.fullAddress || null,
          age: input.age,
          preferred_language: input.preferredLanguage,
          guardian_name:
            input.applicantType === "student" &&
            input.age !== null &&
            input.age < 18
              ? input.guardianName || null
              : null,
          guardian_phone:
            input.applicantType === "student" &&
            input.age !== null &&
            input.age < 18
              ? input.guardianPhone || null
              : null,
          guardian_relation:
            input.applicantType === "student" &&
            input.age !== null &&
            input.age < 18
              ? input.guardianRelation || null
              : null,
          course_id: resolvedCourseId,
          course_slug: resolvedCourseSlug,
          course_title_snapshot: resolvedCourseTitle,
          preferred_timing:
            input.applicantType === "student"
              ? input.preferredTiming || null
              : null,
          qualification:
            input.applicantType === "teacher"
              ? input.qualification || null
              : null,
          experience_years:
            input.applicantType === "teacher"
              ? input.experienceYears || null
              : null,
          specialization:
            input.applicantType === "teacher"
              ? input.specialization || null
              : null,
          languages_known:
            input.applicantType === "teacher" ? input.languagesKnown : [],
          photo_path: input.photoPath || null,
          cv_path:
            input.applicantType === "teacher" ? input.cvPath || null : null,
          certificate_paths: (input.certificatePaths || []).filter(Boolean),
          message: input.message || null,
          status: "pending",
          is_flagged: false,
          submitted_from_ip: safeIp,
          created_at: serverNow,
          updated_at: serverNow,
        })
        .select("id, application_number, status, applicant_type, email, created_at")
        .single();

      if (appError || !insertedApp) {
        const code = extractErrorCode(appError);
        logStageError("application_save", code);

        // If a concurrent retry already inserted the same idempotency_key, resume cleanly
        if (code === "23505") {
          const { data: racedApp } = await supabaseAdmin
            .from("applications")
            .select("application_number, status, applicant_type, email, created_at")
            .eq("idempotency_key", input.idempotencyKey)
            .maybeSingle();

          await rollbackPartialSubmission(userId, `${input.idempotencyKey}:unused`);

          if (
            racedApp &&
            typeof racedApp.email === "string" &&
            racedApp.email.toLowerCase() === input.email
          ) {
            return NextResponse.json({
              success: true,
              duplicatePrevented: true,
              application: {
                applicationNumber: racedApp.application_number,
                status: racedApp.status,
                applicantType: racedApp.applicant_type,
                email: racedApp.email,
                submittedAt: racedApp.created_at,
              },
            });
          }
        }

        await rollbackPartialSubmission(userId, input.idempotencyKey);

        if (VALIDATION_PG_CODES.has(code)) {
          return errorResponse(
            400,
            "VALIDATION_ERROR",
            "Please check the highlighted fields and try again."
          );
        }
        return errorResponse(
          500,
          isSchemaError(code)
            ? "DATABASE_SCHEMA_OUTDATED"
            : "APPLICATION_SAVE_FAILED",
          "We could not save your application. Your draft is safe — please retry."
        );
      }

      appRow = insertedApp;
    } catch (err) {
      logStageError("application_save", extractErrorCode(err));
      await rollbackPartialSubmission(userId, input.idempotencyKey);
      return errorResponse(
        500,
        "APPLICATION_SAVE_FAILED",
        "We could not save your application. Your draft is safe — please retry."
      );
    }

    // 13. Optional education records (non-blocking if optional history insert warns; logged safely)
    const validEduRows = (input.education || []).filter(
      (e) => e.institutionName.trim().length > 0
    );
    let educationSaved = true;
    let educationWarning: string | undefined;

    if (validEduRows.length > 0) {
      try {
        const { error: eduError } = await supabaseAdmin
          .from("application_education")
          .insert(
            validEduRows.map((entry) => ({
              application_id: appRow.id,
              user_id: userId,
              education_type: entry.educationType,
              institution_name: entry.institutionName,
              degree_title: entry.degreeTitle || null,
              completion_year: entry.completionYear,
              details: entry.details || null,
            }))
          );

        if (eduError) {
          educationSaved = false;
          educationWarning =
            "Your application was submitted, but optional education history could not be saved.";
          logStageError("education_save", extractErrorCode(eduError));
        }
      } catch (err) {
        educationSaved = false;
        educationWarning =
          "Your application was submitted, but optional education history could not be saved.";
        logStageError("education_save", extractErrorCode(err));
      }
    }

    return NextResponse.json(
      {
        success: true,
        educationSaved,
        ...(educationWarning ? { educationWarning } : {}),
        application: {
          applicationNumber: appRow.application_number,
          status: appRow.status,
          applicantType: appRow.applicant_type,
          email: appRow.email,
          submittedAt: appRow.created_at,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    logStageError("unexpected", extractErrorCode(err));
    return errorResponse(
      500,
      "UNEXPECTED_ERROR",
      "Something went wrong while submitting. Please try again."
    );
  }
}
