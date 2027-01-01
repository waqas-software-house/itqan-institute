import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireTeacher, isValidUuid } from '@/lib/admission/auth-server';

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
    const requestedTeacherId = searchParams.get('teacher_id');

    if (courseId && courseId !== 'all' && !isValidUuid(courseId)) {
      return NextResponse.json({ error: 'Invalid course_id' }, { status: 400 });
    }

    let targetTeacherId = auth.user.teacherId;
    if (auth.user.role === 'admin' && requestedTeacherId) {
      if (!isValidUuid(requestedTeacherId)) {
        return NextResponse.json({ error: 'Invalid teacher_id' }, { status: 400 });
      }
      targetTeacherId = requestedTeacherId;
    }

    // Resolve teacher's assigned courses so students list matches teacher dashboard
    let allowedCourseIds: string[] | null = null;
    if (targetTeacherId) {
      const { data: teacherCourses, error: coursesError } = await supabaseAdmin
        .from('courses')
        .select('id, title')
        .eq('teacher_id', targetTeacherId);

      if (coursesError) throw coursesError;
      allowedCourseIds = (teacherCourses || []).map((c) => c.id);

      if (allowedCourseIds.length === 0) {
        return NextResponse.json({ students: [], courses: [], count: 0 });
      }

      if (courseId && courseId !== 'all' && !allowedCourseIds.includes(courseId)) {
        return NextResponse.json({ students: [], courses: teacherCourses || [], count: 0 });
      }
    }

    let query = supabaseAdmin
      .from('enrollments')
      .select(`
        id,
        course_id,
        status,
        progress,
        enrolled_at,
        students:student_id (
          id,
          full_name,
          email,
          phone,
          country,
          avatar_url,
          is_active
        ),
        courses:course_id (
          id,
          title
        )
      `)
      .eq('status', 'active');

    if (courseId && courseId !== 'all') {
      query = query.eq('course_id', courseId);
    } else if (allowedCourseIds) {
      query = query.in('course_id', allowedCourseIds);
    }

    const { data: enrollments, error } = await query;
    if (error) throw error;

    const students = (enrollments || [])
      .map((e) => {
        const student = Array.isArray(e.students) ? e.students[0] : e.students;
        const course = Array.isArray(e.courses) ? e.courses[0] : e.courses;
        if (!student?.id) return null;

        return {
          enrollment_id: e.id,
          id: student.id,
          name: student.full_name || null,
          email: student.email || null,
          phone: student.phone || null,
          country: student.country || null,
          avatar_url: student.avatar_url || null,
          avatar: student.full_name ? student.full_name.charAt(0).toUpperCase() : '?',
          course: course?.title || null,
          course_id: e.course_id,
          progress: typeof e.progress === 'number' ? e.progress : null,
          status: student.is_active === false ? 'inactive' : 'active',
          enrolled_at: e.enrolled_at || null,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    return NextResponse.json({
      students,
      count: students.length,
    });
  } catch (error: unknown) {
    console.error('Students fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch students' }, { status: 500 });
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
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

    const sanitizedRecords = attendanceData.map((row: Record<string, unknown>) => {
      const status = typeof row.status === 'string' && allowedStatuses.has(row.status)
        ? row.status
        : 'absent';
      return {
        teacher_id: auth.user.role === 'admin' && typeof row.teacher_id === 'string'
          ? row.teacher_id
          : auth.user.teacherId,
        student_id: typeof row.student_id === 'string' ? row.student_id : null,
        course_id: typeof row.course_id === 'string' ? row.course_id : null,
        date: typeof row.date === 'string' ? row.date.trim() : null,
        status,
        notes: typeof row.notes === 'string' ? row.notes.slice(0, 500) : null,
      };
    });

    if (
      sanitizedRecords.some(
        (r) =>
          !r.teacher_id || !isValidUuid(r.teacher_id) ||
          !r.student_id || !isValidUuid(r.student_id) ||
          !r.course_id || !isValidUuid(r.course_id) ||
          !r.date || !dateRegex.test(r.date)
      )
    ) {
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
    return NextResponse.json({ error: 'Failed to save attendance' }, { status: 500 });
  }
}
