import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireTeacher } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

// GET /api/teacher/profile - Get teacher profile
export async function GET(request: Request) {
  const auth = await requireTeacher(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { data: teacher, error } = await supabaseAdmin
      .from('teachers')
      .select('*')
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (error || !teacher) {
      return NextResponse.json({ error: 'Teacher profile not found' }, { status: 404 });
    }

    return NextResponse.json({ profile: teacher });
  } catch (error: unknown) {
    console.error('Profile fetch error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch profile';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

// PUT /api/teacher/profile - Update teacher profile
export async function PUT(request: Request) {
  const auth = await requireTeacher(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const { full_name, phone, specialization, bio, credentials, photo_url, whatsapp } = body;

    const { data: updatedTeacher, error } = await supabaseAdmin
      .from('teachers')
      .update({
        full_name,
        phone,
        specialization,
        bio,
        credentials,
        photo_url,
        whatsapp,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', auth.user.id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!updatedTeacher) {
      return NextResponse.json({ error: 'Teacher profile not found' }, { status: 404 });
    }

    if (full_name) {
      await supabaseAdmin
        .from('users')
        .update({ full_name })
        .eq('id', auth.user.id);
    }

    return NextResponse.json({
      success: true,
      profile: updatedTeacher,
      message: 'Profile updated successfully',
    });
  } catch (error: unknown) {
    console.error('Profile update error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to update profile';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
