import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import {
  admissionSubmitSchema,
  verifyTurnstileToken,
} from "@/lib/admission/validation";
import { checkRateLimit, getClientIp } from "@/lib/admission/rate-limit";
import { isSupabaseConfigured, isValidUuid } from "@/lib/admission/auth-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const ip = getClientIp(request);

  try {
    // 1. IP rate limiting (max 8 submissions per 15 minutes per IP)
    const ipLimit = await checkRateLimit(`submit:ip:${ip}`, 8, 15 * 60);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many submission attempts. Please try again in a few minutes." },
        {
          status: 429,
          headers: { "Retry-After": String(ipLimit.retryAfterSeconds) },
        }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: "Admission service is not connected to the database yet." },
        { status: 503 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    // 2. Server-side validation with Zod
    const parsed = admissionSubmitSchema.safeParse(rawBody);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "form";
        if (!fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      }
      return NextResponse.json(
        { error: "Please check the highlighted fields.", fieldErrors },
        { status: 400 }
      );
    }

    const input = parsed.data;

    // 3. Per-email rate limit (max 4 per hour)
    const emailLimit = await checkRateLimit(`submit:email:${input.email}`, 4, 60 * 60);
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: "Too many attempts for this email. Please try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(emailLimit.retryAfterSeconds) },
        }
      );
    }

    // 4. Verify CAPTCHA (when TURNSTILE_SECRET_KEY is configured)
    const captchaResult = await verifyTurnstileToken(input.captchaToken, ip);
    if (!captchaResult.success) {
      return NextResponse.json(
        { error: captchaResult.error || "Verification check failed." },
        { status: 400 }
      );
    }

    // 5. Idempotency check so retries never create duplicate applications
    const { data: existingApp } = await supabaseAdmin
      .from("applications")
      .select("application_number, status, applicant_type, email, created_at")
      .eq("idempotency_key", input.idempotencyKey)
      .maybeSingle();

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

    // 6. Verify selected course from database (students only)
    let resolvedCourseId: string | null = null;
    let resolvedCourseSlug: string | null = null;
    let resolvedCourseTitle: string | null = null;

    if (input.applicantType === "student" && input.courseId) {
      const courseLookup = isValidUuid(input.courseId)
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

      const { data: courseRow } = await courseLookup;
      if (!courseRow) {
        return NextResponse.json(
          {
            error: "Please select a valid course.",
            fieldErrors: { courseId: "Selected course was not found." },
          },
          { status: 400 }
        );
      }
      resolvedCourseId = courseRow.id;
      resolvedCourseSlug = courseRow.slug;
      resolvedCourseTitle = courseRow.title;
    }

    // 7. Create Supabase Auth account (passwords are NEVER stored in app tables)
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

    if (authError || !authData.user) {
      const msg = authError?.message || "";
      const isDuplicate =
        msg.toLowerCase().includes("already") ||
        msg.toLowerCase().includes("registered") ||
        msg.toLowerCase().includes("exists");

      return NextResponse.json(
        {
          error: isDuplicate
            ? "An account with this email already exists. Please sign in or use a different email."
            : "Could not create your account right now. Please try again.",
          fieldErrors: isDuplicate
            ? { email: "This email is already registered." }
            : undefined,
        },
        { status: isDuplicate ? 409 : 400 }
      );
    }

    const userId = authData.user.id;
    const serverNow = new Date().toISOString();
    const combinedPhone = input.phone.startsWith("+")
      ? input.phone
      : `${input.countryCode} ${input.phone}`.trim();

    // Server-enforced initial role & status (never trust client status/role)
    const serverRole = input.applicantType === "teacher" ? "teacher" : "student";
    const safeIp = ip !== "unknown" && /^[0-9a-fA-F.:]+$/.test(ip) ? ip : null;

    try {
      // 8. Create profile row (no password)
      const { error: profileError } = await supabaseAdmin.from("profiles").insert({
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
      });

      if (profileError) {
        throw new Error(`profile_insert:${profileError.message}`);
      }

      // 9. Create unified application row (status = 'pending', server created_at)
      const { data: appRow, error: appError } = await supabaseAdmin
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
          guardian_name: input.applicantType === "student" && input.age !== null && input.age < 18 ? input.guardianName || null : null,
          guardian_phone: input.applicantType === "student" && input.age !== null && input.age < 18 ? input.guardianPhone || null : null,
          guardian_relation: input.applicantType === "student" && input.age !== null && input.age < 18 ? input.guardianRelation || null : null,
          course_id: resolvedCourseId,
          course_slug: resolvedCourseSlug,
          course_title_snapshot: resolvedCourseTitle,
          preferred_timing: input.applicantType === "student" ? input.preferredTiming || null : null,
          qualification: input.applicantType === "teacher" ? input.qualification || null : null,
          experience_years: input.applicantType === "teacher" ? input.experienceYears || null : null,
          specialization: input.applicantType === "teacher" ? input.specialization || null : null,
          languages_known: input.applicantType === "teacher" ? input.languagesKnown : [],
          photo_path: input.photoPath || null,
          cv_path: input.applicantType === "teacher" ? input.cvPath || null : null,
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

      if (appError || !appRow) {
        throw new Error(`application_insert:${appError?.message || "unknown"}`);
      }

      // 10. Optional education records
      const validEduRows = (input.education || []).filter((e) => e.institutionName.trim().length > 0);
      if (validEduRows.length > 0) {
        await supabaseAdmin.from("application_education").insert(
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
      }

      return NextResponse.json(
        {
          success: true,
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
    } catch (insertErr) {
      // Roll back auth user and profile so retries do not hit duplicate email
      console.error("[admissions/submit] Save failed, rolling back:", insertErr);
      try {
        await supabaseAdmin.from("profiles").delete().eq("id", userId);
        await supabaseAdmin.auth.admin.deleteUser(userId);
      } catch (rollbackErr) {
        console.error("[admissions/submit] Rollback error:", rollbackErr);
      }

      return NextResponse.json(
        { error: "We could not save your application. Your draft is safe — please retry." },
        { status: 500 }
      );
    }
  } catch (err) {
    console.error("[admissions/submit] Unexpected error:", err);
    return NextResponse.json(
      { error: "Something went wrong while submitting. Please try again." },
      { status: 500 }
    );
  }
}
