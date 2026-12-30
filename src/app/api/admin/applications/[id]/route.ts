import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { isValidUuid, requireAdmin } from "@/lib/admission/auth-server";

export const dynamic = "force-dynamic";

const reviewActionSchema = z.object({
  status: z.enum(["pending", "under_review", "approved", "rejected", "deferred"]),
  adminNotes: z.string().max(2000).optional().default(""),
});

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
    console.error("[admin/applications/[id] GET]", err);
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
      console.error("[admin/applications/[id] PATCH]", updateError?.message);
      return NextResponse.json(
        { error: "Failed to update application status." },
        { status: 500 }
      );
    }

    const isApproved = status === "approved";

    // Sync approval state on profiles (teachers ONLY gain access after approval)
    await supabaseAdmin
      .from("profiles")
      .update({
        is_approved: isApproved,
        updated_at: now,
      })
      .eq("id", existing.user_id);

    // Sync legacy `users` table if a row exists
    await supabaseAdmin
      .from("users")
      .update({
        is_approved: isApproved,
        is_active: status !== "rejected",
        updated_at: now,
      })
      .eq("id", existing.user_id);

    // When approving, optionally ensure legacy student/teacher/enrollment records exist
    if (isApproved) {
      if (existing.applicant_type === "student") {
        const { data: existingStudent } = await supabaseAdmin
          .from("students")
          .select("id")
          .eq("email", existing.email)
          .maybeSingle();

        let studentId = existingStudent?.id as string | undefined;
        if (!studentId) {
          const { data: createdStudent } = await supabaseAdmin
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
          studentId = createdStudent?.id;
        }

        if (studentId && existing.course_id) {
          await supabaseAdmin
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
        }
      } else if (existing.applicant_type === "teacher") {
        const { data: existingTeacher } = await supabaseAdmin
          .from("teachers")
          .select("id")
          .eq("email", existing.email)
          .maybeSingle();

        if (!existingTeacher) {
          await supabaseAdmin.from("teachers").insert({
            user_id: existing.user_id,
            full_name: existing.full_name,
            email: existing.email,
            phone: existing.phone,
            country: existing.country,
            specialization: existing.specialization || "General Islamic Studies",
            credentials: existing.qualification || null,
            status: "active",
          });
        } else {
          await supabaseAdmin
            .from("teachers")
            .update({ status: "active", updated_at: now })
            .eq("id", existingTeacher.id);
        }
      }
    }

    return NextResponse.json({
      success: true,
      application: updated,
    });
  } catch (err) {
    console.error("[admin/applications/[id] PATCH] Unexpected:", err);
    return NextResponse.json(
      { error: "Failed to update application." },
      { status: 500 }
    );
  }
}
