import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isValidUuid, requireAdmin } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, private' };

// GET /api/admin/lessons/[id] - Get single recorded lesson
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    if (!id || !isValidUuid(id)) {
      return NextResponse.json({ error: 'Valid lesson ID is required' }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from('recorded_lessons')
      .select('*, courses(title), teachers(full_name)')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return NextResponse.json({ error: 'Recorded lesson not found' }, { status: 404 });
    }

    return NextResponse.json({ lesson: data }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('Error fetching lesson:', error);
    return NextResponse.json(
      { error: 'Failed to fetch recorded lesson' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

// PATCH /api/admin/lessons/[id] - Update recorded lesson
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    if (!id || !isValidUuid(id)) {
      return NextResponse.json({ error: 'Valid lesson ID is required' }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const allowedKeys = new Set([
      'title',
      'description',
      'course_id',
      'teacher_id',
      'video_url',
      'thumbnail_url',
      'duration',
      'file_size',
      'file_format',
      'is_published',
      'is_free_preview',
      'requires_enrollment',
    ]);

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
      if (allowedKeys.has(key)) updates[key] = value;
    }

    if (updates.is_published === true) {
      updates.published_at = new Date().toISOString();
    }

    const { data, error } = await supabaseAdmin
      .from('recorded_lessons')
      .update(updates)
      .eq('id', id)
      .select('*, courses(title), teachers(full_name)')
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return NextResponse.json({ error: 'Recorded lesson not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, lesson: data }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('Error updating lesson:', error);
    return NextResponse.json(
      { error: 'Failed to update recorded lesson' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

// DELETE /api/admin/lessons/[id] - Delete recorded lesson
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    if (!id || !isValidUuid(id)) {
      return NextResponse.json({ error: 'Valid lesson ID is required' }, { status: 400 });
    }

    const { error } = await supabaseAdmin
      .from('recorded_lessons')
      .delete()
      .eq('id', id);

    if (error) throw error;

    return NextResponse.json(
      { success: true, message: 'Recorded lesson deleted successfully' },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Error deleting lesson:', error);
    return NextResponse.json(
      { error: 'Failed to delete recorded lesson' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
