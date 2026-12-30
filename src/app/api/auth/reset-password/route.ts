import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isSupabaseConfigured } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Authentication service is not configured.' }, { status: 503 });
  }

  try {
    const authHeader = request.headers.get('authorization');
    const body = await request.json().catch(() => ({}));
    const tokenFromHeader = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : null;
    const token = tokenFromHeader || (typeof body?.accessToken === 'string' ? body.accessToken.trim() : '');
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!token || token.split('.').length !== 3) {
      return NextResponse.json({ error: 'Valid recovery session token is required.' }, { status: 401 });
    }

    if (password.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400 });
    }

    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: 'Recovery link has expired or is invalid.' }, { status: 401 });
    }

    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(user.id, {
      password,
    });

    if (updateError) {
      return NextResponse.json({ error: 'Failed to reset password. Please request a new link.' }, { status: 400 });
    }

    // Revoke existing refresh tokens after password change
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
    if (supabaseAnonKey) {
      const client = createClient(supabaseUrl, supabaseAnonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      await client.auth.signOut().catch(() => undefined);
    }

    return NextResponse.json({
      success: true,
      message: 'Your password has been updated successfully.',
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to reset password right now.' },
      { status: 500 }
    );
  }
}
