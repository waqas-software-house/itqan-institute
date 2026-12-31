import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export type AppRole = "admin" | "teacher" | "student";

export interface AuthenticatedAdmin {
  id: string;
  email: string;
  role: "admin";
  legacyUserId?: string | null;
}

export interface AuthenticatedTeacher {
  id: string;
  email: string;
  role: "teacher" | "admin";
  teacherId: string | null;
}

export interface AuthenticatedStudent {
  id: string;
  email: string;
  role: "student" | "admin";
  studentId: string | null;
}

export type AdminAuthResult =
  | { admin: AuthenticatedAdmin; errorResponse?: never }
  | { admin?: never; errorResponse: NextResponse };

export type TeacherAuthResult =
  | { user: AuthenticatedTeacher; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse };

export type StudentAuthResult =
  | { user: AuthenticatedStudent; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse };

interface VerifiedIdentity {
  id: string;
  email: string;
  role: AppRole;
  isActive: boolean;
  isApproved: boolean;
  legacyUserId?: string | null;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY &&
      !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("placeholder")
  );
}

export function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

/**
 * Escapes PostgREST filter metacharacters before interpolating user input into `.or(...)`.
 */
export function sanitizeFilterTerm(input: string): string {
  return input.replace(/[%_,().\\"'`]/g, "").trim().slice(0, 100);
}

/**
 * Verifies a real Supabase Auth JWT from `Authorization: Bearer <token>` and
 * loads authoritative role/status flags from `profiles` (or legacy `users`).
 * Never trusts plain JSON tokens, query parameters, or client-writable cookies.
 */
async function authenticateBearer(
  request: Request
): Promise<
  | { identity: VerifiedIdentity; errorResponse?: never }
  | { identity?: never; errorResponse: NextResponse }
> {
  if (!isSupabaseConfigured()) {
    return {
      errorResponse: NextResponse.json(
        { error: "Database is not configured on this environment." },
        { status: 503 }
      ),
    };
  }

  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return {
      errorResponse: NextResponse.json(
        { error: "Unauthorized — valid session token required." },
        { status: 401 }
      ),
    };
  }

  const token = authHeader.slice(7).trim();
  if (!token || token.split(".").length !== 3) {
    return {
      errorResponse: NextResponse.json(
        { error: "Unauthorized — invalid token format." },
        { status: 401 }
      ),
    };
  }

  try {
    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return {
        errorResponse: NextResponse.json(
          { error: "Unauthorized — session expired or invalid." },
          { status: 401 }
        ),
      };
    }

    // 1. Check `admin_identity_links` up front (global revocation kill-switch across ALL auth paths)
    const { data: adminLink, error: linkError } = await supabaseAdmin
      .from("admin_identity_links")
      .select("legacy_user_id, is_active, revoked_at")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (linkError && linkError.code !== "42P01" && linkError.code !== "PGRST205") {
      const code =
        typeof linkError.code === "string" && linkError.code.trim()
          ? linkError.code.trim().slice(0, 64)
          : "UNKNOWN";
      console.error(
        JSON.stringify({
          scope: "auth.server",
          stage: "admin_identity_links_lookup",
          code,
        })
      );
      return {
        errorResponse: NextResponse.json(
          { error: "Authorization check failed. Please retry." },
          { status: 500 }
        ),
      };
    }

    if (adminLink && (adminLink.is_active !== true || adminLink.revoked_at !== null)) {
      return {
        errorResponse: NextResponse.json(
          { error: "Forbidden — administrator access has been revoked." },
          { status: 403 }
        ),
      };
    }

    const loadLegacyById = async (legacyId: string) => {
      const { data: legacyWithApproval, error: legacyError } = await supabaseAdmin
        .from("users")
        .select("id, email, role, is_active, is_approved")
        .eq("id", legacyId)
        .maybeSingle();

      if (legacyError?.code === "42703") {
        const { data: legacyBasic } = await supabaseAdmin
          .from("users")
          .select("id, email, role, is_active")
          .eq("id", legacyId)
          .maybeSingle();
        return { row: legacyBasic, error: null };
      }
      return { row: legacyWithApproval, error: legacyError };
    };

    const isLegacyAdminValid = (row: {
      role: string | null;
      is_active: boolean | null;
      is_approved?: boolean | null;
    } | null): boolean => {
      if (!row || row.role !== "admin" || row.is_active !== true) return false;
      return "is_approved" in row && row.is_approved !== undefined
        ? row.is_approved === true
        : row.is_active === true;
    };

    // 2. Check `admission_profiles` (Auth-linked admission schema, leaves legacy `profiles` untouched)
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("admission_profiles")
      .select("id, email, role, is_active, is_approved, legacy_user_id")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError && profileError.code !== "42P01" && profileError.code !== "PGRST205") {
      const code =
        typeof profileError.code === "string" && profileError.code.trim()
          ? profileError.code.trim().slice(0, 64)
          : "UNKNOWN";
      console.error(
        JSON.stringify({
          scope: "auth.server",
          stage: "admission_profiles_lookup",
          code,
        })
      );
      return {
        errorResponse: NextResponse.json(
          { error: "Authorization check failed. Please retry." },
          { status: 500 }
        ),
      };
    }

    if (profile) {
      if (
        profile.role !== "admin" &&
        profile.role !== "teacher" &&
        profile.role !== "student"
      ) {
        return {
          errorResponse: NextResponse.json(
            { error: "Forbidden — account role is invalid." },
            { status: 403 }
          ),
        };
      }

      // If this profile is an admin linked via profile.legacy_user_id OR admin_identity_links,
      // verify BOTH the active identity link AND the legacy admin record are still valid.
      const effectiveLegacyId =
        profile.legacy_user_id || adminLink?.legacy_user_id || null;
      if (profile.role === "admin" && effectiveLegacyId) {
        if (!adminLink || adminLink.legacy_user_id !== effectiveLegacyId) {
          return {
            errorResponse: NextResponse.json(
              { error: "Forbidden — administrator identity link is missing or inactive." },
              { status: 403 }
            ),
          };
        }

        const { row: linkedLegacy, error: linkedError } = await loadLegacyById(
          effectiveLegacyId
        );
        if (linkedError) {
          console.error(
            JSON.stringify({
              scope: "auth.server",
              stage: "linked_legacy_admin_lookup",
              code: typeof linkedError.code === "string" ? linkedError.code.slice(0, 64) : "UNKNOWN",
            })
          );
          return {
            errorResponse: NextResponse.json(
              { error: "Forbidden — linked administrator status could not be verified." },
              { status: 403 }
            ),
          };
        }

        if (!isLegacyAdminValid(linkedLegacy)) {
          return {
            errorResponse: NextResponse.json(
              { error: "Forbidden — linked legacy administrator account is inactive or unapproved." },
              { status: 403 }
            ),
          };
        }
      }

      return {
        identity: {
          id: profile.id,
          email: profile.email || user.email || "",
          role: profile.role,
          isActive: profile.is_active === true,
          isApproved: profile.is_approved === true,
          legacyUserId: profile.legacy_user_id ?? null,
        },
      };
    }

    // 3. Fallback when NO `admission_profiles` row exists:
    //    Use active `admin_identity_links.legacy_user_id` if present, else exact UUID `user.id`.
    const legacyLookupId = adminLink?.legacy_user_id || user.id;
    const { row: legacyUser, error: legacyError } = await loadLegacyById(legacyLookupId);

    if (legacyError) {
      const code =
        typeof legacyError.code === "string" && legacyError.code.trim()
          ? legacyError.code.trim().slice(0, 64)
          : "UNKNOWN";
      console.error(
        JSON.stringify({
          scope: "auth.server",
          stage: "legacy_users_lookup",
          code,
        })
      );
    }

    if (
      legacyUser &&
      (legacyUser.role === "admin" ||
        legacyUser.role === "teacher" ||
        legacyUser.role === "student")
    ) {
      if (adminLink?.legacy_user_id && !isLegacyAdminValid(legacyUser)) {
        return {
          errorResponse: NextResponse.json(
            { error: "Forbidden — verified administrator link is inactive or unapproved." },
            { status: 403 }
          ),
        };
      }

      const isApproved =
        "is_approved" in legacyUser && legacyUser.is_approved !== undefined
          ? legacyUser.is_approved === true
          : legacyUser.is_active === true;
      return {
        identity: {
          id: user.id,
          email: legacyUser.email || user.email || "",
          role: legacyUser.role,
          isActive: legacyUser.is_active === true,
          isApproved,
          legacyUserId: legacyUser.id,
        },
      };
    }

    return {
      errorResponse: NextResponse.json(
        { error: "Forbidden — account role not found." },
        { status: 403 }
      ),
    };
  } catch {
    return {
      errorResponse: NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      ),
    };
  }
}

export async function requireAdmin(request: Request): Promise<AdminAuthResult> {
  const auth = await authenticateBearer(request);
  if (auth.errorResponse) {
    return { errorResponse: auth.errorResponse };
  }

  const { identity } = auth;
  if (identity.role !== "admin" || !identity.isActive || !identity.isApproved) {
    return {
      errorResponse: NextResponse.json(
        { error: "Forbidden — admin access required." },
        { status: 403 }
      ),
    };
  }

  return {
    admin: {
      id: identity.id,
      email: identity.email,
      role: "admin",
      legacyUserId: identity.legacyUserId ?? null,
    },
  };
}

export async function requireTeacher(request: Request): Promise<TeacherAuthResult> {
  const auth = await authenticateBearer(request);
  if (auth.errorResponse) {
    return { errorResponse: auth.errorResponse };
  }

  const { identity } = auth;
  const isAdmin =
    identity.role === "admin" && identity.isActive && identity.isApproved;
  const isApprovedTeacher =
    identity.role === "teacher" && identity.isActive && identity.isApproved;

  if (!isAdmin && !isApprovedTeacher) {
    return {
      errorResponse: NextResponse.json(
        { error: "Forbidden — approved teacher access required." },
        { status: 403 }
      ),
    };
  }

  const { data: teacher } = await supabaseAdmin
    .from("teachers")
    .select("id")
    .eq("user_id", identity.id)
    .maybeSingle();

  if (!teacher && !isAdmin) {
    return {
      errorResponse: NextResponse.json(
        { error: "Teacher profile not found." },
        { status: 404 }
      ),
    };
  }

  return {
    user: {
      id: identity.id,
      email: identity.email,
      role: isAdmin ? "admin" : "teacher",
      teacherId: teacher?.id ?? null,
    },
  };
}

export async function requireStudent(request: Request): Promise<StudentAuthResult> {
  const auth = await authenticateBearer(request);
  if (auth.errorResponse) {
    return { errorResponse: auth.errorResponse };
  }

  const { identity } = auth;
  const isAdmin =
    identity.role === "admin" && identity.isActive && identity.isApproved;
  const isActiveStudent = identity.role === "student" && identity.isActive;

  if (!isAdmin && !isActiveStudent) {
    return {
      errorResponse: NextResponse.json(
        { error: "Forbidden — student access required." },
        { status: 403 }
      ),
    };
  }

  let { data: student } = await supabaseAdmin
    .from("students")
    .select("id")
    .eq("user_id", identity.id)
    .maybeSingle();

  if (!student) {
    const fallback = await supabaseAdmin
      .from("students")
      .select("id")
      .eq("id", identity.id)
      .maybeSingle();
    student = fallback.data;
  }

  return {
    user: {
      id: identity.id,
      email: identity.email,
      role: isAdmin ? "admin" : "student",
      studentId: student?.id ?? null,
    },
  };
}
