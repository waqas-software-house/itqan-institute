import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireStudent, isValidUuid } from '@/lib/admission/auth-server';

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

    const { data: enrollments, error: enrollmentsError } = await supabaseAdmin
      .from('enrollments')
      .select('*, courses(title, id), teachers(full_name)')
      .eq('student_id', targetStudentId)
      .eq('status', 'active');

    if (enrollmentsError) {
      console.error('Enrollments fetch error:', enrollmentsError);
    }

    const { data: attendance } = await supabaseAdmin
      .from('attendance')
      .select('status')
      .eq('student_id', targetStudentId);

    const totalAttendance = attendance?.length || 0;
    const presentCount = attendance?.filter((a) => a.status === 'present').length || 0;
    const attendanceRate = totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 0;

    const { data: sessions } = await supabaseAdmin
      .from('sessions')
      .select('*, courses(title), teachers(full_name)')
      .eq('student_id', targetStudentId)
      .gte('scheduled_date', new Date().toISOString().split('T')[0])
      .order('scheduled_date', { ascending: true })
      .limit(5);

    const { data: certificates } = await supabaseAdmin
      .from('certificates')
      .select('*')
      .eq('student_id', targetStudentId);

    return NextResponse.json({
      enrollments: enrollments || [],
      upcomingSessions: sessions || [],
      certificates: certificates || [],
      attendanceRate,
    });
  } catch (error: unknown) {
    console.error('Student dashboard error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch dashboard data';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
