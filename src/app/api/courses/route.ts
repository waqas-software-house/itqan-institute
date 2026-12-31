import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { courses as staticCourses } from '@/lib/courses-data';

export const dynamic = 'force-dynamic';

function getFallbackCourses(category: string | null, level: string | null, status: string | null) {
  let list = staticCourses.map((c) => ({
    id: c.id,
    title: c.title,
    slug: c.slug,
    level: c.level,
    category: c.category,
    description: c.description,
    duration: c.duration,
    schedule: c.schedule,
    fee_min: c.feeMin,
    fee_max: c.feeMax,
    prerequisites: c.prerequisites,
    image_url: c.image,
    core_books: c.coreBooks.join(', '),
    next_course: c.nextCourse,
    display_order: c.order,
    status: c.status,
  }));

  if (category && category !== 'All' && category !== 'all') {
    list = list.filter((c) => c.category === category);
  }
  if (level && level !== 'All') {
    list = list.filter((c) => c.level === level);
  }
  if (status) {
    list = list.filter((c) => c.status === status);
  }
  return list.sort((a, b) => a.display_order - b.display_order);
}

// GET /api/courses - Get all courses with filtering
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const level = searchParams.get('level');
    const requestedStatus = searchParams.get('status') || 'published';
    let status = 'published';

    if (requestedStatus !== 'published') {
      const { requireAdmin } = await import('@/lib/admission/auth-server');
      const auth = await requireAdmin(request);
      if (!auth.errorResponse) {
        status = requestedStatus;
      } else {
        status = 'published';
      }
    }

    // Check if environment variables are set; fall back to bundled courses catalog
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const fallback = getFallbackCourses(category, level, status);
      return NextResponse.json({
        courses: fallback,
        count: fallback.length,
      });
    }

    let query = supabaseAdmin
      .from('courses')
      .select(`
        *,
        teachers:teacher_id (
          full_name,
          photo_url,
          specialization
        )
      `)
      .order('display_order', { ascending: true });

    if (category && category !== 'All') {
      query = query.eq('category', category);
    }

    if (level && level !== 'All') {
      query = query.eq('level', level);
    }

    if (status) {
      query = query.eq('status', status);
    }

    const { data: courses, error } = await query;

    if (error) throw error;

    return NextResponse.json({ 
      courses: courses || [],
      count: courses?.length || 0
    });

  } catch (error: unknown) {
    console.error('Courses fetch error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch courses';
    return NextResponse.json(
      { error: errorMessage, courses: [] },
      { status: 500 }
    );
  }
}
