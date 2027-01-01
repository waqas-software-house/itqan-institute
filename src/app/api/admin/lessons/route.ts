import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireAdmin, isValidUuid } from '@/lib/admission/auth-server';
import { type TeacherRef, type CourseRef, getJoinValue } from '@/types/supabase';

export const dynamic = 'force-dynamic';

// GET /api/admin/lessons - Get all recorded lessons with global counts
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get('courseId');
    const teacherId = searchParams.get('teacherId');
    const isPublished = searchParams.get('isPublished');

    if (courseId && !isValidUuid(courseId)) {
      return NextResponse.json({ error: 'Invalid courseId' }, { status: 400 });
    }
    if (teacherId && !isValidUuid(teacherId)) {
      return NextResponse.json({ error: 'Invalid teacherId' }, { status: 400 });
    }

    let query = supabaseAdmin
      .from('recorded_lessons')
      .select(`
        *,
        courses(title),
        teachers(full_name)
      `)
      .order('created_at', { ascending: false });

    if (courseId) {
      query = query.eq('course_id', courseId);
    }

    if (teacherId) {
      query = query.eq('teacher_id', teacherId);
    }

    if (isPublished === 'true' || isPublished === 'false') {
      query = query.eq('is_published', isPublished === 'true');
    }

    const [{ data: lessons, error }, { count: totalCount }, { count: publishedCount }] =
      await Promise.all([
        query,
        supabaseAdmin
          .from('recorded_lessons')
          .select('*', { count: 'exact', head: true }),
        supabaseAdmin
          .from('recorded_lessons')
          .select('*', { count: 'exact', head: true })
          .eq('is_published', true),
      ]);

    if (error) {
      console.error('Error fetching lessons:', error);
      return NextResponse.json(
        { error: 'Failed to fetch lessons' },
        { status: 500 }
      );
    }

    const formattedLessons = (lessons || []).map((l) => ({
      id: l.id,
      title: l.title,
      description: l.description ?? null,
      course_id: l.course_id,
      course_title: getJoinValue<CourseRef>(l.courses as unknown as CourseRef)?.title || null,
      teacher_id: l.teacher_id,
      teacher_name: getJoinValue<TeacherRef>(l.teachers as unknown as TeacherRef)?.full_name || null,
      video_url: l.video_url,
      thumbnail_url: l.thumbnail_url ?? null,
      duration: l.duration ?? null,
      file_size: l.file_size ?? null,
      file_format: l.file_format ?? null,
      is_published: Boolean(l.is_published),
      published_at: l.published_at ?? null,
      is_free_preview: Boolean(l.is_free_preview),
      requires_enrollment: l.requires_enrollment !== false,
      views_count: typeof l.views_count === 'number' ? l.views_count : 0,
      likes_count: typeof l.likes_count === 'number' ? l.likes_count : 0,
      created_at: l.created_at,
    }));

    const total = totalCount ?? formattedLessons.length;
    const published =
      publishedCount ?? formattedLessons.filter((l) => l.is_published).length;

    return NextResponse.json({
      lessons: formattedLessons,
      stats: {
        total,
        published,
        draft: Math.max(0, total - published),
      },
      globalTotal: total,
    });
  } catch (error: unknown) {
    console.error('Error fetching lessons:', error);
    return NextResponse.json(
      { error: 'Failed to fetch lessons' },
      { status: 500 }
    );
  }
}

// POST /api/admin/lessons - Create a new recorded lesson
export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = await request.json();
    const {
      title,
      description,
      course_id,
      teacher_id,
      video_url,
      thumbnail_url,
      duration,
      file_size,
      file_format,
      is_published = false,
      is_free_preview = false,
      requires_enrollment = true,
    } = body;

    if (
      typeof title !== 'string' || !title.trim() ||
      typeof video_url !== 'string' || !video_url.trim() ||
      !isValidUuid(course_id) ||
      !isValidUuid(teacher_id)
    ) {
      return NextResponse.json(
        { error: 'Valid title, course_id, teacher_id, and video_url are required' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const publishedFlag = Boolean(is_published);

    const { data, error } = await supabaseAdmin
      .from('recorded_lessons')
      .insert({
        title: title.trim(),
        description: typeof description === 'string' && description.trim() ? description.trim() : null,
        course_id,
        teacher_id,
        video_url: video_url.trim(),
        thumbnail_url: typeof thumbnail_url === 'string' && thumbnail_url.trim() ? thumbnail_url.trim() : null,
        duration: typeof duration === 'number' && Number.isFinite(duration) && duration >= 0 ? duration : null,
        file_size: typeof file_size === 'number' && Number.isFinite(file_size) && file_size >= 0 ? file_size : null,
        file_format: typeof file_format === 'string' && file_format.trim() ? file_format.trim() : null,
        is_published: publishedFlag,
        published_at: publishedFlag ? now : null,
        is_free_preview: Boolean(is_free_preview),
        requires_enrollment: Boolean(requires_enrollment),
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating lesson:', error);
      return NextResponse.json(
        { error: 'Failed to create lesson' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Recorded lesson created successfully',
      lesson: data,
    });
  } catch (error: unknown) {
    console.error('Error creating lesson:', error);
    return NextResponse.json(
      { error: 'Failed to create lesson' },
      { status: 500 }
    );
  }
}
