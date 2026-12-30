import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireTeacher } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

// GET /api/teacher/schedule - Get teacher's upcoming sessions
export async function GET(request: Request) {
  const auth = await requireTeacher(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    if (!auth.user.teacherId && auth.user.role !== 'admin') {
      return NextResponse.json({ error: 'Teacher not found' }, { status: 404 });
    }

    let query = supabaseAdmin
      .from('sessions')
      .select('id, course_id, student_id, scheduled_date, scheduled_time, duration, status, session_type, meeting_link, location, notes, created_at, updated_at')
      .gte('scheduled_date', new Date().toISOString().split('T')[0])
      .order('scheduled_date', { ascending: true })
      .order('scheduled_time', { ascending: true });

    if (auth.user.teacherId) {
      query = query.eq('teacher_id', auth.user.teacherId);
    }

    const { data: sessions, error } = await query;
    if (error) throw error;

    const sessionsWithDetails = await Promise.all(
      (sessions || []).map(async (session) => {
        const [{ data: course }, { data: student }] = await Promise.all([
          supabaseAdmin.from('courses').select('title').eq('id', session.course_id).single(),
          supabaseAdmin.from('students').select('full_name').eq('id', session.student_id).single(),
        ]);
        return {
          ...session,
          course_title: course?.title || 'Unknown Course',
          student_name: student?.full_name || 'Unknown Student',
        };
      })
    );

    return NextResponse.json({
      sessions: sessionsWithDetails,
      count: sessionsWithDetails.length,
    });
  } catch (error: unknown) {
    console.error('Teacher schedule fetch error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch schedule';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
