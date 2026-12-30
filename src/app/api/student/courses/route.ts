import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireStudent } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

// GET /api/student/courses - Get courses enrolled by the student
export async function GET(request: Request) {
  const auth = await requireStudent(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { data: enrollments, error } = await supabaseAdmin
      .from('enrollments')
      .select(`
        *,
        courses:course_id (
          *,
          teachers:teacher_id (
            full_name,
            photo_url,
            specialization
          )
        )
      `)
      .eq('student_id', auth.user.studentId || auth.user.id)
      .eq('status', 'active');

    if (error) throw error;

    return NextResponse.json({
      enrollments: enrollments || [],
      count: enrollments?.length || 0,
    });
  } catch (error: unknown) {
    console.error('Enrolled courses fetch error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch enrolled courses';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
