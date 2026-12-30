import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { requireAdmin } from "@/lib/admission/auth-server";
import { sanitizeSearchTerm } from "@/lib/admission/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20", 10) || 20));
    const status = searchParams.get("status") || "";
    const applicantType = searchParams.get("type") || "";
    const search = sanitizeSearchTerm(searchParams.get("search"));

    let query = supabaseAdmin
      .from("applications")
      .select(
        `
          id,
          application_number,
          user_id,
          applicant_type,
          full_name,
          email,
          phone,
          country_code,
          country,
          city,
          age,
          preferred_language,
          guardian_name,
          guardian_phone,
          guardian_relation,
          course_id,
          course_slug,
          course_title_snapshot,
          preferred_timing,
          qualification,
          experience_years,
          specialization,
          languages_known,
          photo_path,
          cv_path,
          certificate_paths,
          message,
          status,
          is_flagged,
          flag_reason,
          reviewed_by,
          reviewed_at,
          admin_notes,
          created_at,
          updated_at
        `,
        { count: "exact" }
      )
      .order("created_at", { ascending: false })
      .range((page - 1) * limit, page * limit - 1);

    if (
      status &&
      ["pending", "under_review", "approved", "rejected", "deferred"].includes(status)
    ) {
      query = query.eq("status", status);
    }

    if (applicantType && ["student", "teacher"].includes(applicantType)) {
      query = query.eq("applicant_type", applicantType);
    }

    if (search) {
      query = query.or(
        `full_name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%,application_number.ilike.%${search}%`
      );
    }

    const { data, error, count } = await query;

    if (error) {
      console.error("[admin/applications GET]", error.message);
      return NextResponse.json(
        { error: "Failed to load applications." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      applications: data || [],
      total: count || 0,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil((count || 0) / limit)),
    });
  } catch (err) {
    console.error("[admin/applications GET] Unexpected:", err);
    return NextResponse.json(
      { error: "Failed to load applications." },
      { status: 500 }
    );
  }
}
