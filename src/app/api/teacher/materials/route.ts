import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireTeacher } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

// GET /api/teacher/materials - Get materials for teacher's courses
export async function GET(request: Request) {
  const auth = await requireTeacher(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get('course_id');

    let query = supabaseAdmin.from('course_materials').select('*');

    if (courseId) {
      if (auth.user.role !== 'admin') {
        const { data: course } = await supabaseAdmin
          .from('courses')
          .select('id, teacher_id')
          .eq('id', courseId)
          .maybeSingle();

        if (!course || course.teacher_id !== auth.user.teacherId) {
          return NextResponse.json({ error: 'Access denied' }, { status: 403 });
        }
      }
      query = query.eq('course_id', courseId);
    } else if (auth.user.teacherId) {
      const { data: courses } = await supabaseAdmin
        .from('courses')
        .select('id')
        .eq('teacher_id', auth.user.teacherId);

      if (courses && courses.length > 0) {
        query = query.in('course_id', courses.map((c) => c.id));
      } else {
        return NextResponse.json({ materials: [] });
      }
    }

    const { data: materials, error } = await query.order('created_at', { ascending: false });
    if (error) throw error;

    return NextResponse.json({ materials: materials || [] });
  } catch (error: unknown) {
    console.error('Materials fetch error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch materials';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

// POST /api/teacher/materials - Add new material (verifies course ownership)
export async function POST(request: Request) {
  const auth = await requireTeacher(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const { course_id, title, description, file_url, file_type } = body;

    if (!course_id || !title) {
      return NextResponse.json(
        { error: 'course_id and title are required' },
        { status: 400 }
      );
    }

    const { data: course } = await supabaseAdmin
      .from('courses')
      .select('id, teacher_id')
      .eq('id', course_id)
      .maybeSingle();

    if (!course) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    }

    if (auth.user.role !== 'admin' && course.teacher_id !== auth.user.teacherId) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    const { data: material, error } = await supabaseAdmin
      .from('course_materials')
      .insert([{
        course_id,
        title,
        description,
        file_url,
        file_type,
      }])
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, material });
  } catch (error: unknown) {
    console.error('Material upload error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to add material';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
