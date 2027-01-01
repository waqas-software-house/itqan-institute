import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireAdmin, isValidUuid } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

// DELETE /api/admin/sessions/[id] - Delete a live class session
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { id } = await params;

    if (!id || !isValidUuid(id)) {
      return NextResponse.json(
        { error: 'Valid session ID is required' },
        { status: 400 }
      );
    }

    const { error } = await supabaseAdmin
      .from('sessions')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting session:', error);
      return NextResponse.json(
        { error: 'Failed to delete session' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Session deleted successfully',
    });
  } catch (error: unknown) {
    console.error('Error deleting session:', error);
    return NextResponse.json(
      { error: 'Failed to delete session' },
      { status: 500 }
    );
  }
}

// PATCH /api/admin/sessions/[id] - Update a live class session
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { id } = await params;
    const body = await request.json();

    if (!id || !isValidUuid(id)) {
      return NextResponse.json(
        { error: 'Valid session ID is required' },
        { status: 400 }
      );
    }

    if (body.course_id !== undefined && body.course_id !== null && !isValidUuid(body.course_id)) {
      return NextResponse.json({ error: 'Invalid course_id' }, { status: 400 });
    }
    if (body.teacher_id !== undefined && body.teacher_id !== null && !isValidUuid(body.teacher_id)) {
      return NextResponse.json({ error: 'Invalid teacher_id' }, { status: 400 });
    }

    const allowedFields = [
      'title',
      'description',
      'course_id',
      'teacher_id',
      'scheduled_date',
      'scheduled_time',
      'duration_minutes',
      'meeting_platform',
      'meeting_url',
      'meeting_id',
      'meeting_password',
      'max_participants',
      'waiting_room_enabled',
      'status',
      'is_recorded',
      'recording_url',
    ] as const;

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    for (const key of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(body, key)) {
        updates[key] = body[key];
      }
    }

    const { data, error } = await supabaseAdmin
      .from('sessions')
      .update(updates)
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) {
      console.error('Error updating session:', error);
      return NextResponse.json(
        { error: 'Failed to update session' },
        { status: 500 }
      );
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Session updated successfully',
      session: data
    });
  } catch (error: unknown) {
    console.error('Error updating session:', error);
    return NextResponse.json(
      { error: 'Failed to update session' },
      { status: 500 }
    );
  }
}
