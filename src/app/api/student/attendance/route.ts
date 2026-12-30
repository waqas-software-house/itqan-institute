import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireStudent } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

// GET /api/student/attendance - Get student attendance history
export async function GET(request: Request) {
  const auth = await requireStudent(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get('course_id');

    let query = supabaseAdmin
      .from('attendance')
      .select('*, courses(title), teachers(full_name)')
      .eq('student_id', auth.user.studentId || auth.user.id)
      .order('date', { ascending: false });

    if (courseId) {
      query = query.eq('course_id', courseId);
    }

    const { data: attendance, error } = await query;
    if (error) throw error;

    return NextResponse.json({
      attendance: attendance || [],
      count: attendance?.length || 0,
    });
  } catch (error: unknown) {
    console.error('Attendance fetch error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch attendance';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
