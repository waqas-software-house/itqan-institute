import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export interface AuthenticatedAdmin {
  id: string;
  email: string;
  role: "admin";
}

export type AdminAuthResult =
  | { admin: AuthenticatedAdmin; errorResponse?: never }
  | { admin?: never; errorResponse: NextResponse };

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY &&
      !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("placeholder")
  );
}

/**
 * Verifies a real Supabase Auth JWT from Authorization: Bearer <token>
 * and checks admin role strictly in the database (`profiles` or `users`).
 * Never trusts plain JSON tokens or client-writable cookies.
 */
export async function requireAdmin(request: Request): Promise<AdminAuthResult> {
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

    // Check `profiles` first (new schema)
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("id, email, role, is_active, is_approved")
      .eq("id", user.id)
      .maybeSingle();

    if (
      profile &&
      profile.role === "admin" &&
      profile.is_active === true &&
      profile.is_approved === true
    ) {
      return {
        admin: {
          id: profile.id,
          email: profile.email || user.email || "",
          role: "admin",
        },
      };
    }

    // Fallback check against existing `users` table for legacy admin accounts
    const { data: legacyUser } = await supabaseAdmin
      .from("users")
      .select("id, email, role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (
      legacyUser &&
      legacyUser.role === "admin" &&
      legacyUser.is_active === true
    ) {
      return {
        admin: {
          id: legacyUser.id,
          email: legacyUser.email || user.email || "",
          role: "admin",
        },
      };
    }

    return {
      errorResponse: NextResponse.json(
        { error: "Forbidden — admin access required." },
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

export function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}
