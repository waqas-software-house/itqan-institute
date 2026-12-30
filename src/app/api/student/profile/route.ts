import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireStudent } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

// GET /api/student/profile - Get student profile
export async function GET(request: Request) {
  const auth = await requireStudent(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { data: student, error } = await supabaseAdmin
      .from('students')
      .select('*')
      .eq('id', auth.user.studentId || auth.user.id)
      .maybeSingle();

    if (error || !student) {
      return NextResponse.json({ error: 'Student profile not found' }, { status: 404 });
    }

    return NextResponse.json({ profile: student });
  } catch (error: unknown) {
    console.error('Profile fetch error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch profile';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

// PUT /api/student/profile - Update student profile
export async function PUT(request: Request) {
  const auth = await requireStudent(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const { full_name, phone, country, age, language, avatar_url } = body;

    const { data: updatedStudent, error } = await supabaseAdmin
      .from('students')
      .update({
        full_name,
        phone,
        country,
        age,
        language,
        avatar_url,
        updated_at: new Date().toISOString(),
      })
      .eq('id', auth.user.studentId || auth.user.id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!updatedStudent) {
      return NextResponse.json({ error: 'Student profile not found' }, { status: 404 });
    }

    if (full_name) {
      await supabaseAdmin
        .from('users')
        .update({ full_name })
        .eq('id', auth.user.id);
    }

    return NextResponse.json({
      success: true,
      profile: updatedStudent,
      message: 'Profile updated successfully',
    });
  } catch (error: unknown) {
    console.error('Profile update error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to update profile';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
