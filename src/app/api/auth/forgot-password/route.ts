import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { checkRateLimit, getClientIp } from '@/lib/admission/rate-limit';
import { getPasswordResetRedirectUrl } from '@/lib/site-url';

export const dynamic = 'force-dynamic';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = await checkRateLimit(`forgot-pw:${ip}`, 5, 15 * 60);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) {
      return NextResponse.json({ error: 'A valid email address is required.' }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (supabaseUrl && supabaseAnonKey && !supabaseUrl.includes('placeholder')) {
      const redirectTo = getPasswordResetRedirectUrl();
      // Server-initiated recovery uses implicit flow so the emailed link delivers
      // `#access_token=...&refresh_token=...&type=recovery` directly to `/auth/reset-password/`
      // and works in any browser or device without requiring a local PKCE code_verifier.
      const supabase = createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
          detectSessionInUrl: false,
          flowType: 'implicit',
        },
      });
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo,
      });
      if (error) {
        const safeCode =
          typeof error.code === 'string' && error.code.trim()
            ? error.code.trim().slice(0, 64)
            : 'RESET_EMAIL_ERROR';
        console.error(
          JSON.stringify({
            scope: 'auth.forgot_password',
            stage: 'reset_password_for_email',
            code: safeCode,
          })
        );
      }
    }

    // Always return generic success to prevent account enumeration
    return NextResponse.json(
      {
        success: true,
        message: 'If an account exists with this email, a password reset link has been sent.',
      },
      { headers: { 'Cache-Control': 'no-store, private' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'Unable to process password reset request right now.' },
      { status: 500 }
    );
  }
}
