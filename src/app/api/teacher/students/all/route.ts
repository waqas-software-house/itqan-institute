import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireTeacher } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

interface EnrollmentRecord {
  id: string;
  course_id: string;
  students: Record<string, unknown>;
  courses?: { title?: string };
}

// GET /api/teacher/students/all - Get all students for a teacher
export async function GET(request: Request) {
  const auth = await requireTeacher(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    if (!auth.user.teacherId && auth.user.role !== 'admin') {
      return NextResponse.json({ error: 'Teacher not found' }, { status: 404 });
    }

    let query = supabaseAdmin
      .from('enrollments')
      .select('*, students(*), courses(title)')
      .eq('status', 'active');

    if (auth.user.teacherId) {
      query = query.eq('teacher_id', auth.user.teacherId);
    }

    const { data: enrollments, error } = await query;
    if (error) throw error;

    const students =
      enrollments?.map((e: EnrollmentRecord) => ({
        ...e.students,
        course_id: e.course_id,
        course_title: e.courses?.title,
        enrollment_id: e.id,
      })) || [];

    return NextResponse.json({
      students,
      count: students.length,
    });
  } catch (error: unknown) {
    console.error('Teacher students fetch error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch students';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
