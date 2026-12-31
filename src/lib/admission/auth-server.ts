import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export type AppRole = "admin" | "teacher" | "student";

export interface AuthenticatedAdmin {
  id: string;
  email: string;
  role: "admin";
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

    // Check `admission_profiles` first (Auth-linked admission schema, leaves legacy `profiles` untouched)
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("admission_profiles")
      .select("id, email, role, is_active, is_approved")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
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
    }

    if (
      profile &&
      (profile.role === "admin" ||
        profile.role === "teacher" ||
        profile.role === "student")
    ) {
      return {
        identity: {
          id: profile.id,
          email: profile.email || user.email || "",
          role: profile.role,
          isActive: profile.is_active === true,
          isApproved: profile.is_approved === true,
        },
      };
    }

    // Fallback check strictly by exact UUID against legacy `users` table (never auto-match by email)
    let legacyUser: {
      id: string;
      email: string | null;
      role: string | null;
      is_active: boolean | null;
      is_approved?: boolean | null;
    } | null = null;

    const { data: legacyWithApproval, error: legacyError } = await supabaseAdmin
      .from("users")
      .select("id, email, role, is_active, is_approved")
      .eq("id", user.id)
      .maybeSingle();

    if (legacyError?.code === "42703") {
      // Older schema without `is_approved` column on `users`
      const { data: legacyBasic } = await supabaseAdmin
        .from("users")
        .select("id, email, role, is_active")
        .eq("id", user.id)
        .maybeSingle();
      legacyUser = legacyBasic;
    } else if (legacyError) {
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
    } else {
      legacyUser = legacyWithApproval;
    }

    if (
      legacyUser &&
      (legacyUser.role === "admin" ||
        legacyUser.role === "teacher" ||
        legacyUser.role === "student")
    ) {
      const isApproved =
        "is_approved" in legacyUser && legacyUser.is_approved !== undefined
          ? legacyUser.is_approved === true
          : legacyUser.is_active === true;
      return {
        identity: {
          id: legacyUser.id,
          email: legacyUser.email || user.email || "",
          role: legacyUser.role,
          isActive: legacyUser.is_active === true,
          isApproved,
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
