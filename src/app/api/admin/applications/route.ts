import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { requireAdmin } from "@/lib/admission/auth-server";
import { sanitizeSearchTerm } from "@/lib/admission/validation";
import {
  enrichApplications,
  getGlobalApplicationStats,
  type ApplicationRow,
} from "@/lib/admission/admin-records";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };
const SORTABLE_COLUMNS = new Set([
  "created_at",
  "full_name",
  "status",
  "reviewed_at",
  "application_number",
]);

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20", 10) || 20));
    const status = (searchParams.get("status") || "").trim();
    const applicantType = (searchParams.get("type") || "").trim();
    const search = sanitizeSearchTerm(searchParams.get("search"));
    const sortByRaw = (searchParams.get("sortBy") || "created_at").trim();
    const sortBy = SORTABLE_COLUMNS.has(sortByRaw) ? sortByRaw : "created_at";
    const sortDir = (searchParams.get("sortDir") || "desc").trim().toLowerCase() === "asc";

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
          full_address,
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
          student_record_id,
          teacher_record_id,
          admission_record_id,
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
      .order(sortBy, { ascending: sortDir })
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

    const [{ data, error, count }, globalStats] = await Promise.all([
      query,
      getGlobalApplicationStats(),
    ]);

    if (error) {
      console.error("[admin/applications GET]", error.message);
      return NextResponse.json(
        { error: "Failed to load applications." },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const enriched = await enrichApplications((data || []) as ApplicationRow[], {
      includeEducation: true,
    });
    const filteredTotal = count || 0;

    return NextResponse.json(
      {
        success: true,
        applications: enriched,
        total: filteredTotal,
        filteredTotal,
        globalTotal: globalStats.total,
        stats: globalStats,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(filteredTotal / limit)),
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error("[admin/applications GET] Unexpected:", err);
    return NextResponse.json(
      { error: "Failed to load applications." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
