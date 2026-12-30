import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireStudent, isValidUuid } from '@/lib/admission/auth-server';
import { type TeacherRef, type CourseRef, getJoinValue } from '@/types/supabase';

export const dynamic = 'force-dynamic';

// GET /api/student/sessions - Get live classes for enrolled courses
export async function GET(request: Request) {
  const auth = await requireStudent(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    let studentId = auth.user.studentId;
    if (auth.user.role === 'admin') {
      const requestedUserId = new URL(request.url).searchParams.get('userId');
      if (requestedUserId) {
        if (!isValidUuid(requestedUserId)) {
          return NextResponse.json({ error: 'Invalid user ID' }, { status: 400 });
        }
        const { data: student } = await supabaseAdmin
          .from('students')
          .select('id')
          .eq('user_id', requestedUserId)
          .maybeSingle();
        studentId = student?.id ?? null;
      }
    }

    if (!studentId) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 });
    }

    const { data: enrollments } = await supabaseAdmin
      .from('enrollments')
      .select('course_id')
      .eq('student_id', studentId)
      .eq('status', 'active');

    const courseIds = enrollments?.map((e) => e.course_id) || [];

    if (courseIds.length === 0) {
      return NextResponse.json({ sessions: [] });
    }

    const now = new Date().toISOString();

    const { data: sessions, error } = await supabaseAdmin
      .from('sessions')
      .select(`
        *,
        courses!inner(title),
        teachers!inner(full_name, photo_url)
      `)
      .gte('scheduled_at', now)
      .in('course_id', courseIds)
      .order('scheduled_at', { ascending: true });

    if (error) {
      console.error('Error fetching student sessions:', error);
      return NextResponse.json({ error: 'Failed to fetch sessions' }, { status: 500 });
    }

    const formattedSessions =
      sessions?.map((s) => ({
        id: s.id,
        title: s.title,
        description: s.description,
        course_id: s.course_id,
        course_title: getJoinValue<CourseRef>(s.courses as unknown as CourseRef)?.title || 'Unknown',
        teacher_name: getJoinValue<TeacherRef>(s.teachers as unknown as TeacherRef)?.full_name || 'Unknown',
        teacher_photo: getJoinValue<TeacherRef>(s.teachers as unknown as TeacherRef)?.photo_url,
        scheduled_at: s.scheduled_at,
        duration: s.duration,
        meeting_url: s.meeting_url,
        meeting_platform: s.meeting_platform,
        status: s.status,
        is_recorded: s.is_recorded,
        max_participants: s.max_participants,
        created_at: s.created_at,
      })) || [];

    return NextResponse.json({ sessions: formattedSessions });
  } catch (error: unknown) {
    console.error('Error fetching student sessions:', error);
    return NextResponse.json({ error: 'Failed to fetch sessions' }, { status: 500 });
  }
}
