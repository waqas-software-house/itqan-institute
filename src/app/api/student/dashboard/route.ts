import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireStudent, isValidUuid } from '@/lib/admission/auth-server';
import { APP_TIMEZONE, getTodayDateInTimeZone } from '@/lib/timezone';

export const dynamic = 'force-dynamic';

// GET /api/student/dashboard - Get student dashboard stats and recent data
export async function GET(request: Request) {
  const auth = await requireStudent(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const requestedStudentId = searchParams.get('studentId');

    let targetStudentId: string;
    if (auth.user.role === 'admin' && requestedStudentId) {
      if (!isValidUuid(requestedStudentId)) {
        return NextResponse.json({ error: 'Invalid student ID' }, { status: 400 });
      }
      targetStudentId = requestedStudentId;
    } else {
      targetStudentId = auth.user.studentId || auth.user.id;
    }

    if (!isValidUuid(targetStudentId)) {
      return NextResponse.json({ error: 'Valid student ID required' }, { status: 400 });
    }

    const today = getTodayDateInTimeZone(APP_TIMEZONE);

    const [enrollmentsRes, attendanceRes, sessionsRes, certificatesRes] =
      await Promise.all([
        supabaseAdmin
          .from('enrollments')
          .select('*, courses(title, id), teachers(full_name)')
          .eq('student_id', targetStudentId)
          .eq('status', 'active'),
        supabaseAdmin
          .from('attendance')
          .select('status')
          .eq('student_id', targetStudentId),
        supabaseAdmin
          .from('sessions')
          .select('*, courses(title), teachers(full_name)')
          .eq('student_id', targetStudentId)
          .gte('scheduled_date', today)
          .order('scheduled_date', { ascending: true })
          .limit(5),
        supabaseAdmin
          .from('certificates')
          .select('*')
          .eq('student_id', targetStudentId),
      ]);

    if (enrollmentsRes.error) {
      console.error('Enrollments fetch error:', enrollmentsRes.error);
    }

    const attendance = attendanceRes.data || [];
    const totalAttendance = attendance.length;
    const presentCount = attendance.filter((a) => a.status === 'present').length;
    const attendanceRate =
      totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : null;

    return NextResponse.json({
      enrollments: enrollmentsRes.data || [],
      upcomingSessions: sessionsRes.data || [],
      certificates: certificatesRes.data || [],
      attendanceRate,
      attendanceCount: totalAttendance,
      timezone: APP_TIMEZONE,
    });
  } catch (error: unknown) {
    console.error('Student dashboard error:', error);
    return NextResponse.json({ error: 'Failed to fetch dashboard data' }, { status: 500 });
  }
}
