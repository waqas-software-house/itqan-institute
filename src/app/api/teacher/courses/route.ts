import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireTeacher } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

// GET /api/teacher/courses - Get courses assigned to the teacher
export async function GET(request: Request) {
  const auth = await requireTeacher(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    if (!auth.user.teacherId && auth.user.role !== 'admin') {
      return NextResponse.json({ error: 'Teacher not found' }, { status: 404 });
    }

    let query = supabaseAdmin.from('courses').select('*');
    if (auth.user.teacherId) {
      query = query.eq('teacher_id', auth.user.teacherId);
    }

    const { data: courses, error } = await query;

    if (error) throw error;

    return NextResponse.json({
      courses: courses || [],
      count: courses?.length || 0,
    });
  } catch (error: unknown) {
    console.error('Teacher courses fetch error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch courses';
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
