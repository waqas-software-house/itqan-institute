import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireAdmin, isValidUuid } from '@/lib/admission/auth-server';
import { type StudentRef, type CourseRef, getJoinValue } from '@/types/supabase';

export const dynamic = 'force-dynamic';

// GET /api/admin/enrollments - Get all enrollments with student and course details
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { data: enrollments, error } = await supabaseAdmin
      .from('enrollments')
      .select(`
        id,
        student_id,
        course_id,
        status,
        progress,
        enrolled_at,
        students(full_name, email),
        courses(title)
      `)
      .order('enrolled_at', { ascending: false });

    if (error) {
      console.error('Error fetching enrollments:', error);
      return NextResponse.json(
        { error: 'Failed to fetch enrollments' },
        { status: 500 }
      );
    }

    const formattedEnrollments = (enrollments || []).map((e) => {
      const student = getJoinValue<StudentRef>(e.students as unknown as StudentRef);
      const course = getJoinValue<CourseRef>(e.courses as unknown as CourseRef);
      return {
        id: e.id,
        student_id: e.student_id,
        course_id: e.course_id,
        status: e.status || null,
        progress: typeof e.progress === 'number' ? e.progress : null,
        enrolled_at: e.enrolled_at || null,
        student_name: student?.full_name || null,
        course_title: course?.title || null,
      };
    });

    const stats = {
      total: formattedEnrollments.length,
      active: formattedEnrollments.filter((e) => e.status === 'active').length,
      completed: formattedEnrollments.filter((e) => e.status === 'completed').length,
      dropped: formattedEnrollments.filter((e) => e.status === 'dropped' || e.status === 'cancelled').length,
    };

    return NextResponse.json({
      enrollments: formattedEnrollments,
      stats,
      globalTotal: stats.total,
    });
  } catch (error: unknown) {
    console.error('Error fetching enrollments:', error);
    return NextResponse.json(
      { error: 'Failed to fetch enrollments' },
      { status: 500 }
    );
  }
}

// POST /api/admin/enrollments - Create new enrollments for a student (deduplicated)
export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { student_id, course_ids } = await request.json();

    if (!student_id || !isValidUuid(student_id)) {
      return NextResponse.json(
        { error: 'A valid student ID is required' },
        { status: 400 }
      );
    }

    if (!Array.isArray(course_ids) || course_ids.length === 0) {
      return NextResponse.json(
        { error: 'At least one course ID is required' },
        { status: 400 }
      );
    }

    const uniqueCourseIds = Array.from(
      new Set(course_ids.map((id: unknown) => (typeof id === 'string' ? id.trim() : '')))
    );
    if (uniqueCourseIds.some((id) => !isValidUuid(id))) {
      return NextResponse.json(
        { error: 'All course IDs must be valid UUIDs' },
        { status: 400 }
      );
    }

    // Check existing enrollments so we never create duplicates
    const { data: existing, error: existingErr } = await supabaseAdmin
      .from('enrollments')
      .select('id, course_id, status')
      .eq('student_id', student_id)
      .in('course_id', uniqueCourseIds);

    if (existingErr) {
      console.error('Error checking existing enrollments:', existingErr);
      return NextResponse.json(
        { error: 'Failed to verify existing enrollments' },
        { status: 500 }
      );
    }

    const existingCourseIds = new Set((existing || []).map((row) => row.course_id));
    const newCourseIds = uniqueCourseIds.filter((id) => !existingCourseIds.has(id));

    if (newCourseIds.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Student is already enrolled in all selected course(s)',
        enrollments: existing || [],
        skippedDuplicates: uniqueCourseIds.length,
      });
    }

    const now = new Date().toISOString();
    const enrollmentData = newCourseIds.map((course_id) => ({
      student_id,
      course_id,
      status: 'active',
      enrolled_at: now,
      progress: 0,
    }));

    const { data, error } = await supabaseAdmin
      .from('enrollments')
      .insert(enrollmentData)
      .select();

    if (error) {
      console.error('Error creating enrollments:', error);
      return NextResponse.json(
        { error: 'Failed to create enrollments' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Successfully enrolled student in ${newCourseIds.length} course(s)`,
      enrollments: data,
      skippedDuplicates: uniqueCourseIds.length - newCourseIds.length,
    });
  } catch (error: unknown) {
    console.error('Error creating enrollments:', error);
    return NextResponse.json(
      { error: 'Failed to create enrollments' },
      { status: 500 }
    );
  }
}
