import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireTeacher, isValidUuid } from '@/lib/admission/auth-server';
import {
  APP_TIMEZONE,
  getDatePartsInTimeZone,
  getTodayDateInTimeZone,
  getWeekStartDateInTimeZone,
} from '@/lib/timezone';

export const dynamic = 'force-dynamic';

// GET /api/teacher/dashboard - Get teacher dashboard data
export async function GET(request: Request) {
  const auth = await requireTeacher(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const requestedTeacherId = searchParams.get('teacherId');

    let teacherId: string | null = null;
    if (auth.user.role === 'admin' && requestedTeacherId) {
      if (!isValidUuid(requestedTeacherId)) {
        return NextResponse.json({ error: 'Invalid teacher ID' }, { status: 400 });
      }
      teacherId = requestedTeacherId;
    } else {
      teacherId = auth.user.teacherId;
    }

    if (!teacherId) {
      return NextResponse.json(
        { error: 'Teacher ID required' },
        { status: 400 }
      );
    }

    const today = getTodayDateInTimeZone(APP_TIMEZONE);
    const weekStart = getWeekStartDateInTimeZone(APP_TIMEZONE);
    const { year, month } = getDatePartsInTimeZone(new Date(), APP_TIMEZONE);
    const monthStart = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`;

    // Fetch teacher's courses
    const { data: courses, error: coursesError } = await supabaseAdmin
      .from('courses')
      .select('*')
      .eq('teacher_id', teacherId)
      .eq('status', 'published');

    if (coursesError) throw coursesError;

    const courseIds = (courses || []).map((c) => c.id);

    // Guard against `.in('course_id', [])` which errors or behaves inconsistently
    const [enrollmentsRes, sessionsRes, todayRes, weekRes, monthRes, attendanceRes] =
      await Promise.all([
        courseIds.length > 0
          ? supabaseAdmin
              .from('enrollments')
              .select('id, student_id, course_id, status, enrolled_at')
              .in('course_id', courseIds)
              .eq('status', 'active')
          : Promise.resolve({ data: [], error: null }),
        supabaseAdmin
          .from('sessions')
          .select('id, course_id, student_id, scheduled_date, scheduled_time, duration, status, session_type, meeting_link, notes')
          .eq('teacher_id', teacherId)
          .gte('scheduled_date', today)
          .order('scheduled_date', { ascending: true })
          .limit(10),
        supabaseAdmin
          .from('sessions')
          .select('id, course_id, student_id, scheduled_date, scheduled_time, duration, status, session_type, meeting_link, notes')
          .eq('teacher_id', teacherId)
          .eq('scheduled_date', today)
          .order('scheduled_time', { ascending: true }),
        supabaseAdmin
          .from('sessions')
          .select('duration')
          .eq('teacher_id', teacherId)
          .gte('scheduled_date', weekStart),
        supabaseAdmin
          .from('sessions')
          .select('id, status')
          .eq('teacher_id', teacherId)
          .gte('scheduled_date', monthStart)
          .lte('scheduled_date', today),
        supabaseAdmin
          .from('attendance')
          .select('status')
          .eq('teacher_id', teacherId),
      ]);

    if (enrollmentsRes.error) throw enrollmentsRes.error;
    if (sessionsRes.error) throw sessionsRes.error;
    if (todayRes.error) console.error('Today sessions error:', todayRes.error);
    if (attendanceRes.error) throw attendanceRes.error;

    const enrollments = enrollmentsRes.data || [];
    const sessions = sessionsRes.data || [];
    const todaySessions = todayRes.data || [];
    const weekSessions = weekRes.data || [];
    const monthSessions = monthRes.data || [];
    const attendance = attendanceRes.data || [];

    // Bulk-resolve student and course names instead of N+1 `.single()` calls
    const studentIds = Array.from(
      new Set(
        [
          ...enrollments.map((e) => e.student_id),
          ...sessions.map((s) => s.student_id),
          ...todaySessions.map((s) => s.student_id),
        ].filter((id): id is string => typeof id === 'string' && isValidUuid(id))
      )
    );
    const allCourseIds = Array.from(
      new Set(
        [
          ...courseIds,
          ...sessions.map((s) => s.course_id),
          ...todaySessions.map((s) => s.course_id),
        ].filter((id): id is string => typeof id === 'string' && isValidUuid(id))
      )
    );

    const [studentsLookup, coursesLookup] = await Promise.all([
      studentIds.length > 0
        ? supabaseAdmin.from('students').select('id, full_name, email').in('id', studentIds)
        : Promise.resolve({ data: [] }),
      allCourseIds.length > 0
        ? supabaseAdmin.from('courses').select('id, title').in('id', allCourseIds)
        : Promise.resolve({ data: [] }),
    ]);

    const studentMap = new Map(
      (studentsLookup.data || []).map((s) => [s.id, { full_name: s.full_name, email: s.email }])
    );
    const courseMap = new Map(
      (coursesLookup.data || []).map((c) => [c.id, { title: c.title }])
    );

    const enrollmentsWithDetails = enrollments.map((enrollment) => ({
      ...enrollment,
      students: studentMap.get(enrollment.student_id) || null,
      courses: courseMap.get(enrollment.course_id) || null,
    }));

    const sessionsWithDetails = sessions.map((session) => ({
      ...session,
      students: session.student_id ? studentMap.get(session.student_id) || null : null,
      courses: session.course_id ? courseMap.get(session.course_id) || null : null,
    }));

    const todaySessionsWithDetails = todaySessions.map((session) => ({
      ...session,
      students: session.student_id ? studentMap.get(session.student_id) || null : null,
      courses: session.course_id ? courseMap.get(session.course_id) || null : null,
    }));

    const totalSessions = attendance.length;
    const presentCount = attendance.filter((a) => a.status === 'present').length;
    const attendanceRate = totalSessions > 0 ? Math.round((presentCount / totalSessions) * 100) : null;
    const hoursThisWeek = weekSessions.reduce(
      (acc, s) => acc + (typeof s.duration === 'number' ? s.duration : 0),
      0
    );
    const distinctStudentsCount = new Set(enrollments.map((e) => e.student_id)).size;

    return NextResponse.json({
      stats: {
        totalStudents: distinctStudentsCount,
        totalEnrollments: enrollments.length,
        todaysClasses: todaySessions.length,
        totalCourses: courseIds.length,
        hoursThisWeek: Math.round((hoursThisWeek / 60) * 10) / 10,
        classesThisMonth: monthSessions.length,
        completedThisMonth: monthSessions.filter((s) => s.status === 'completed').length,
      },
      todaySchedule: todaySessionsWithDetails,
      students: enrollmentsWithDetails,
      courses: courses || [],
      upcomingSessions: sessionsWithDetails,
      attendanceRate,
      totalSessions,
      timezone: APP_TIMEZONE,
    });
  } catch (error) {
    console.error('Teacher dashboard error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch dashboard data' },
      { status: 500 }
    );
  }
}

