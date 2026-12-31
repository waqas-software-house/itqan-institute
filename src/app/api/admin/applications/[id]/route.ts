import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { isValidUuid, requireAdmin } from "@/lib/admission/auth-server";

export const dynamic = "force-dynamic";

const reviewActionSchema = z.object({
  status: z.enum(["pending", "under_review", "approved", "rejected", "deferred"]),
  adminNotes: z.string().max(2000).optional().default(""),
});

function extractSafeErrorCode(err: unknown): string {
  if (!err || typeof err !== "object") return "UNKNOWN";
  const record = err as { code?: unknown; name?: unknown };
  if (typeof record.code === "string" && record.code.trim()) {
    return record.code.trim().slice(0, 64);
  }
  if (typeof record.name === "string" && record.name.trim()) {
    return record.name.trim().slice(0, 64);
  }
  return "UNKNOWN";
}

function logReviewError(stage: string, code: string) {
  console.error(
    JSON.stringify({
      scope: "admin.applications.review",
      stage,
      code,
    })
  );
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid application ID." }, { status: 400 });
  }

  try {
    const { data: application, error } = await supabaseAdmin
      .from("applications")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error || !application) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }

    const { data: education } = await supabaseAdmin
      .from("application_education")
      .select("*")
      .eq("application_id", id)
      .order("created_at", { ascending: true });

    return NextResponse.json({
      success: true,
      application: {
        ...application,
        education: education || [],
      },
    });
  } catch (err) {
    logReviewError("get_unexpected", extractSafeErrorCode(err));
    return NextResponse.json(
      { error: "Failed to load application details." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid application ID." }, { status: 400 });
  }

  try {
    const rawBody = await request.json();
    const parsed = reviewActionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid review action." },
        { status: 400 }
      );
    }

    const { status, adminNotes } = parsed.data;
    const now = new Date().toISOString();

    const { data: existing, error: fetchError } = await supabaseAdmin
      .from("applications")
      .select("id, user_id, applicant_type, email, full_name, phone, country, age, preferred_language, course_id, preferred_timing, guardian_name, guardian_phone, qualification, specialization, experience_years, languages_known, cv_path, photo_path")
      .eq("id", id)
      .maybeSingle();

    if (fetchError || !existing) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }

    const { data: updated, error: updateError } = await supabaseAdmin
      .from("applications")
      .update({
        status,
        admin_notes: adminNotes.trim() || null,
        reviewed_by: auth.admin.id,
        reviewed_at: now,
        updated_at: now,
      })
      .eq("id", id)
      .select()
      .single();

    if (updateError || !updated) {
      logReviewError("update_application", extractSafeErrorCode(updateError));
      return NextResponse.json(
        { error: "Failed to update application status." },
        { status: 500 }
      );
    }

    const isApproved = status === "approved";
    const warnings: string[] = [];
    let accountConflict = false;

    // Sync approval state on Auth-linked `admission_profiles` (teachers ONLY gain access after approval)
    const { error: profileSyncError } = await supabaseAdmin
      .from("admission_profiles")
      .update({
        is_approved: isApproved,
        is_active: status !== "rejected",
        updated_at: now,
      })
      .eq("id", existing.user_id);

    if (profileSyncError) {
      logReviewError("sync_admission_profile", extractSafeErrorCode(profileSyncError));
      warnings.push("Application status updated, but admission profile sync encountered an issue.");
    }

    // Sync legacy `users` table strictly by exact UUID if a matching row exists
    const { error: legacyUserError } = await supabaseAdmin
      .from("users")
      .update({
        is_approved: isApproved,
        is_active: status !== "rejected",
        updated_at: now,
      })
      .eq("id", existing.user_id);

    if (legacyUserError && legacyUserError.code !== "42703" && legacyUserError.code !== "PGRST204") {
      logReviewError("sync_legacy_user", extractSafeErrorCode(legacyUserError));
    }

    // When approving, create linked student/teacher/enrollment records without auto-merging legacy accounts by email
    if (isApproved) {
      if (existing.applicant_type === "student") {
        const { data: studentByUser, error: studentLookupError } = await supabaseAdmin
          .from("students")
          .select("id, user_id")
          .eq("user_id", existing.user_id)
          .maybeSingle();

        if (studentLookupError) {
          logReviewError("lookup_student_by_user", extractSafeErrorCode(studentLookupError));
        }

        let studentId = studentByUser?.id as string | undefined;

        if (!studentId) {
          // Check email ONLY to detect an existing unlinked/conflicting record — NEVER auto-merge by email
          const { data: studentByEmail } = await supabaseAdmin
            .from("students")
            .select("id, user_id")
            .eq("email", existing.email)
            .maybeSingle();

          if (studentByEmail) {
            accountConflict = true;
            logReviewError("student_email_conflict", "EMAIL_CONFLICT_NO_AUTOMERGE");
            warnings.push(
              "An existing student record already uses this email with a different or unlinked ID. No automatic merge was performed; please link manually if appropriate."
            );
          } else {
            const { data: createdStudent, error: createStudentError } = await supabaseAdmin
              .from("students")
              .insert({
                user_id: existing.user_id,
                full_name: existing.full_name,
                email: existing.email,
                phone: existing.phone,
                country: existing.country,
                age: existing.age ?? 18,
                language: existing.preferred_language || "en",
                guardian_name: existing.guardian_name || null,
                guardian_phone: existing.guardian_phone || null,
                status: "active",
              })
              .select("id")
              .maybeSingle();

            if (createStudentError) {
              logReviewError("create_student", extractSafeErrorCode(createStudentError));
              warnings.push("Application approved, but student record creation encountered an issue.");
            } else {
              studentId = createdStudent?.id;
            }
          }
        }

        if (studentId && existing.course_id) {
          const { error: enrollError } = await supabaseAdmin
            .from("enrollments")
            .upsert(
              {
                student_id: studentId,
                course_id: existing.course_id,
                status: "active",
                enrolled_at: now,
                updated_at: now,
              },
              { onConflict: "student_id,course_id" }
            );
          if (enrollError) {
            logReviewError("upsert_enrollment", extractSafeErrorCode(enrollError));
            warnings.push("Student approved, but course enrollment sync encountered an issue.");
          }
        }
      } else if (existing.applicant_type === "teacher") {
        const { data: teacherByUser, error: teacherLookupError } = await supabaseAdmin
          .from("teachers")
          .select("id, user_id")
          .eq("user_id", existing.user_id)
          .maybeSingle();

        if (teacherLookupError) {
          logReviewError("lookup_teacher_by_user", extractSafeErrorCode(teacherLookupError));
        }

        if (teacherByUser) {
          const { error: teacherUpdateError } = await supabaseAdmin
            .from("teachers")
            .update({ status: "active", updated_at: now })
            .eq("id", teacherByUser.id);
          if (teacherUpdateError) {
            logReviewError("activate_teacher", extractSafeErrorCode(teacherUpdateError));
            warnings.push("Application approved, but teacher activation encountered an issue.");
          }
        } else {
          // Check email ONLY to detect an existing unlinked/conflicting record — NEVER auto-merge by email
          const { data: teacherByEmail } = await supabaseAdmin
            .from("teachers")
            .select("id, user_id")
            .eq("email", existing.email)
            .maybeSingle();

          if (teacherByEmail) {
            accountConflict = true;
            logReviewError("teacher_email_conflict", "EMAIL_CONFLICT_NO_AUTOMERGE");
            warnings.push(
              "An existing teacher record already uses this email with a different or unlinked ID. No automatic merge was performed; please link manually if appropriate."
            );
          } else {
            const { error: createTeacherError } = await supabaseAdmin
              .from("teachers")
              .insert({
                user_id: existing.user_id,
                full_name: existing.full_name,
                email: existing.email,
                phone: existing.phone,
                country: existing.country,
                specialization: existing.specialization || "General Islamic Studies",
                credentials: existing.qualification || null,
                status: "active",
              });
            if (createTeacherError) {
              logReviewError("create_teacher", extractSafeErrorCode(createTeacherError));
              warnings.push("Application approved, but teacher record creation encountered an issue.");
            }
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      application: updated,
      ...(accountConflict ? { accountConflict: true } : {}),
      ...(warnings.length > 0 ? { warnings } : {}),
    });
  } catch (err) {
    logReviewError("patch_unexpected", extractSafeErrorCode(err));
    return NextResponse.json(
      { error: "Failed to update application." },
      { status: 500 }
    );
  }
}
