import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireTeacher } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

// GET /api/teacher/students - Get students enrolled in teacher's courses
export async function GET(request: Request) {
  const auth = await requireTeacher(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    if (!auth.user.teacherId && auth.user.role !== 'admin') {
      return NextResponse.json({ error: 'Teacher not found' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get('course_id');

    let query = supabaseAdmin
      .from('enrollments')
      .select(`
        id,
        course_id,
        students:student_id (
          id,
          full_name,
          email,
          avatar_url
        ),
        courses:course_id (
          id,
          title
        )
      `)
      .eq('status', 'active');

    if (auth.user.teacherId) {
      query = query.eq('teacher_id', auth.user.teacherId);
    }

    if (courseId && courseId !== 'all') {
      query = query.eq('course_id', courseId);
    }

    const { data: enrollments, error } = await query;
    if (error) throw error;

    const students = (enrollments || []).map((e) => {
      const student = Array.isArray(e.students) ? e.students[0] : e.students;
      const course = Array.isArray(e.courses) ? e.courses[0] : e.courses;

      return {
        id: student?.id,
        name: student?.full_name,
        email: student?.email,
        avatar: student?.full_name ? student.full_name.charAt(0) : '?',
        course: course?.title,
        course_id: e.course_id,
      };
    });

    return NextResponse.json({
      students,
      count: students.length,
    });
  } catch (error: unknown) {
    console.error('Students fetch error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch students';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

// POST /api/teacher/students - Save attendance (verified teacher session required)
export async function POST(request: Request) {
  const auth = await requireTeacher(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    if (!auth.user.teacherId && auth.user.role !== 'admin') {
      return NextResponse.json({ error: 'Teacher not found' }, { status: 404 });
    }

    const body = await request.json();
    const { attendance: attendanceData } = body;

    if (!attendanceData || !Array.isArray(attendanceData) || attendanceData.length === 0) {
      return NextResponse.json({ error: 'Attendance data is required' }, { status: 400 });
    }

    const allowedStatuses = new Set(['present', 'absent', 'late', 'excused']);

    // Stamp teacher_id from verified session for teachers and whitelist columns
    const sanitizedRecords = attendanceData.map((row: Record<string, unknown>) => {
      const status = typeof row.status === 'string' && allowedStatuses.has(row.status)
        ? row.status
        : 'absent';
      return {
        teacher_id: auth.user.role === 'admin' && typeof row.teacher_id === 'string'
          ? row.teacher_id
          : auth.user.teacherId,
        student_id: row.student_id,
        course_id: row.course_id,
        date: row.date,
        status,
        notes: typeof row.notes === 'string' ? row.notes.slice(0, 500) : null,
      };
    });

    if (sanitizedRecords.some((r) => !r.teacher_id || !r.student_id || !r.course_id || !r.date)) {
      return NextResponse.json({ error: 'Invalid attendance record fields' }, { status: 400 });
    }

    // Verify teacher owns every referenced course
    if (auth.user.role !== 'admin') {
      const courseIds = Array.from(new Set(sanitizedRecords.map((r) => String(r.course_id))));
      const { data: ownedCourses } = await supabaseAdmin
        .from('courses')
        .select('id')
        .eq('teacher_id', auth.user.teacherId)
        .in('id', courseIds);

      if (!ownedCourses || ownedCourses.length !== courseIds.length) {
        return NextResponse.json({ error: 'Forbidden — course not assigned to teacher' }, { status: 403 });
      }
    }

    const { data, error } = await supabaseAdmin
      .from('attendance')
      .upsert(sanitizedRecords, {
        onConflict: 'teacher_id,student_id,course_id,date',
      })
      .select();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      data,
      message: 'Attendance saved successfully',
    });
  } catch (error: unknown) {
    console.error('Save attendance error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to save attendance';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
