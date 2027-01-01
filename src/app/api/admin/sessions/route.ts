import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isValidUuid, requireAdmin } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, private' };

// GET /api/admin/sessions - Get all live class sessions with real course & teacher names
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get('courseId');
    const teacherId = searchParams.get('teacherId');

    let query = supabaseAdmin
      .from('sessions')
      .select('*, courses(title), teachers(full_name)')
      .order('scheduled_date', { ascending: true })
      .order('scheduled_time', { ascending: true });

    if (courseId) {
      if (!isValidUuid(courseId)) {
        return NextResponse.json({ error: 'Invalid course ID' }, { status: 400 });
      }
      query = query.eq('course_id', courseId);
    }

    if (teacherId) {
      if (!isValidUuid(teacherId)) {
        return NextResponse.json({ error: 'Invalid teacher ID' }, { status: 400 });
      }
      query = query.eq('teacher_id', teacherId);
    }

    const { data: sessions, error } = await query;

    if (error) {
      console.error('Error fetching sessions:', error.code || error.message);
      return NextResponse.json(
        { error: 'Failed to fetch sessions' },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const formattedSessions = (sessions || []).map((s) => {
      const course = Array.isArray(s.courses) ? s.courses[0] : s.courses;
      const teacher = Array.isArray(s.teachers) ? s.teachers[0] : s.teachers;
      return {
        id: s.id,
        title: s.title,
        description: s.description,
        course_id: s.course_id,
        course_title: course?.title || null,
        teacher_id: s.teacher_id,
        teacher_name: teacher?.full_name || null,
        scheduled_date: s.scheduled_date,
        scheduled_time: s.scheduled_time,
        duration: s.duration_minutes ?? s.duration ?? null,
        duration_minutes: s.duration_minutes ?? s.duration ?? null,
        meeting_url: s.meeting_url,
        meeting_platform: s.meeting_platform,
        meeting_id: s.meeting_id,
        meeting_password: s.meeting_password,
        max_participants: s.max_participants,
        status: s.status,
        is_recorded: s.is_recorded,
        recording_url: s.recording_url,
        created_at: s.created_at,
      };
    });

    return NextResponse.json(
      { sessions: formattedSessions, total: formattedSessions.length },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Error fetching sessions:', error);
    return NextResponse.json(
      { error: 'Failed to fetch sessions' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

// POST /api/admin/sessions - Create a new live class session
export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const {
      title,
      description,
      course_id,
      teacher_id,
      scheduled_date,
      scheduled_time,
      duration_minutes,
      meeting_platform = 'jitsi',
      meeting_url,
      meeting_id,
      meeting_password,
      max_participants = 100,
      waiting_room_enabled = false,
    } = body as Record<string, unknown>;

    if (!title || !course_id || !teacher_id || !scheduled_date || !scheduled_time) {
      return NextResponse.json(
        { error: 'Title, course_id, teacher_id, scheduled_date, and scheduled_time are required' },
        { status: 400 }
      );
    }

    if (typeof course_id !== 'string' || !isValidUuid(course_id) || typeof teacher_id !== 'string' || !isValidUuid(teacher_id)) {
      return NextResponse.json(
        { error: 'course_id and teacher_id must be valid UUIDs' },
        { status: 400 }
      );
    }

    let finalMeetingUrl = typeof meeting_url === 'string' ? meeting_url.trim() : '';
    let finalMeetingId = typeof meeting_id === 'string' ? meeting_id.trim() : '';

    if (!finalMeetingUrl && meeting_platform === 'jitsi') {
      finalMeetingId = `itqan-${randomUUID().replace(/-/g, '').slice(0, 16)}`;
      finalMeetingUrl = `https://meet.jit.si/${finalMeetingId}`;
    }

    const { data, error } = await supabaseAdmin
      .from('sessions')
      .insert({
        title: String(title).trim(),
        description: typeof description === 'string' ? description.trim() : null,
        course_id,
        teacher_id,
        scheduled_date: String(scheduled_date).trim(),
        scheduled_time: String(scheduled_time).trim(),
        duration_minutes: Number(duration_minutes) || 60,
        meeting_platform: typeof meeting_platform === 'string' ? meeting_platform : 'jitsi',
        meeting_url: finalMeetingUrl || null,
        meeting_id: finalMeetingId || null,
        meeting_password: typeof meeting_password === 'string' ? meeting_password : null,
        max_participants: Number(max_participants) || 100,
        waiting_room_enabled: Boolean(waiting_room_enabled),
        status: 'scheduled',
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating session:', error.code || error.message);
      return NextResponse.json(
        { error: 'Failed to create session' },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Live class scheduled successfully',
        session: data,
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Error creating session:', error);
    return NextResponse.json(
      { error: 'Failed to create session' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
