import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { getCanonicalSiteUrl, sanitizeNextPath } from "@/lib/site-url";

export const dynamic = "force-dynamic";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "recovery",
  "signup",
  "invite",
  "magiclink",
  "email_change",
  "email",
]);

function mapSafeErrorCode(rawCode: string | null, fallback: string): string {
  const value = (rawCode || "").trim().toLowerCase();
  if (!value) return fallback;
  if (value.includes("expired") || value === "otp_expired") return "otp_expired";
  if (value.includes("access_denied")) return "access_denied";
  if (value.includes("invalid") || value === "otp_disabled") return "invalid_link";
  if (value.includes("pkce") || value.includes("code")) return "exchange_failed";
  return fallback;
}

function redirectNoStore(url: string): NextResponse {
  const response = NextResponse.redirect(url, { status: 302 });
  response.headers.set("Cache-Control", "no-store, private");
  return response;
}

/**
 * Handles Supabase Auth server-side redirects for both:
 *   1. PKCE authorization code (`?code=...&next=/auth/reset-password/`)
 *   2. Email OTP token hash (`?token_hash=...&type=recovery&next=/auth/reset-password/`)
 *
 * Always redirects using the configured canonical production site URL (never
 * Hostinger's internal localhost proxy origin) and validates `next` against open redirects.
 */
export async function GET(request: NextRequest) {
  const siteUrl = getCanonicalSiteUrl();
  const { searchParams } = request.nextUrl;

  const nextPath = sanitizeNextPath(searchParams.get("next"), "/auth/reset-password/");
  const errorParam = searchParams.get("error");
  const errorCodeParam = searchParams.get("error_code");
  const code = searchParams.get("code")?.trim() || "";
  const tokenHash = searchParams.get("token_hash")?.trim() || "";
  const rawType = (searchParams.get("type") || "").trim().toLowerCase();

  if (errorParam || errorCodeParam) {
    const safeCode = mapSafeErrorCode(errorCodeParam || errorParam, "invalid_link");
    return redirectNoStore(
      `${siteUrl}/auth/reset-password/?error=${encodeURIComponent(safeCode)}`
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes("placeholder")) {
    return redirectNoStore(`${siteUrl}/auth/reset-password/?error=service_unavailable`);
  }

  // Build redirect target first so @supabase/ssr can attach session cookies when needed
  const targetUrl = new URL(nextPath, siteUrl);
  const isPasswordRecoveryTarget =
    targetUrl.pathname.startsWith("/auth/reset-password");

  // Forward recovery params directly to the client page so `supabaseBrowser`
  // (which holds any PKCE code_verifier and manages the session for `updateUser()`)
  // establishes the real authenticated recovery session without cookie/localStorage drift.
  if (isPasswordRecoveryTarget) {
    if (tokenHash && ALLOWED_OTP_TYPES.has(rawType as EmailOtpType)) {
      const recoveryUrl = new URL("/auth/reset-password/", siteUrl);
      recoveryUrl.searchParams.set("token_hash", tokenHash);
      recoveryUrl.searchParams.set("type", rawType);
      return redirectNoStore(recoveryUrl.toString());
    }
    if (code) {
      const recoveryUrl = new URL("/auth/reset-password/", siteUrl);
      recoveryUrl.searchParams.set("code", code);
      return redirectNoStore(recoveryUrl.toString());
    }
    return redirectNoStore(`${siteUrl}/auth/reset-password/?error=missing_token`);
  }

  const response = redirectNoStore(targetUrl.toString());

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, {
            ...options,
            httpOnly: options?.httpOnly ?? true,
            sameSite: options?.sameSite ?? "lax",
            secure: process.env.NODE_ENV === "production",
          });
        }
      },
    },
  });

  if (tokenHash && ALLOWED_OTP_TYPES.has(rawType as EmailOtpType)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: rawType as EmailOtpType,
    });

    if (error) {
      const safeCode = mapSafeErrorCode(error.code || error.message, "otp_expired");
      console.error(
        JSON.stringify({
          scope: "auth.callback",
          stage: "verify_otp",
          code: safeCode,
        })
      );
      return redirectNoStore(
        `${siteUrl}/auth/reset-password/?error=${encodeURIComponent(safeCode)}`
      );
    }

    return response;
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      const safeCode = mapSafeErrorCode(error.code || error.message, "exchange_failed");
      console.error(
        JSON.stringify({
          scope: "auth.callback",
          stage: "exchange_code",
          code: safeCode,
        })
      );
      return redirectNoStore(
        `${siteUrl}/auth/reset-password/?error=${encodeURIComponent(safeCode)}`
      );
    }

    return response;
  }

  return redirectNoStore(`${siteUrl}/auth/reset-password/?error=missing_token`);
}
