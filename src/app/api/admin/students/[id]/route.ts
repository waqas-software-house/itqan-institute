import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isValidUuid, requireAdmin } from '@/lib/admission/auth-server';
import { enrichLegacyRecords, isMissingSchemaError } from '@/lib/admission/admin-records';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, private' };
const ALLOWED_STATUSES = new Set(['active', 'inactive', 'pending', 'suspended', 'approved', 'rejected']);

// GET /api/admin/students/[id] - Get single enriched student
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Invalid student ID.' }, { status: 400 });
  }

  try {
    const { data: student, error } = await supabaseAdmin
      .from('students')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error || !student) {
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
    }

    const [enriched] = await enrichLegacyRecords([student], 'student');
    return NextResponse.json(
      { success: true, student: enriched },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('GET student error:', error);
    return NextResponse.json(
      { error: 'Failed to load student details.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

// DELETE /api/admin/students/[id] - Delete a student
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Invalid student ID.' }, { status: 400 });
  }

  try {
    const { data: student, error: fetchError } = await supabaseAdmin
      .from('students')
      .select('id, user_id')
      .eq('id', id)
      .maybeSingle();

    if (fetchError || !student) {
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
    }

    const { error: deleteError } = await supabaseAdmin
      .from('students')
      .delete()
      .eq('id', id);

    if (deleteError) {
      console.error('Error deleting student:', deleteError.code || deleteError.message);
      return NextResponse.json(
        { error: 'Failed to delete student.' },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    // Preserve existing legacy cleanup behavior without failing if no legacy user row exists
    if (student.user_id && isValidUuid(student.user_id)) {
      const { error: userDeleteError } = await supabaseAdmin
        .from('users')
        .delete()
        .eq('id', student.user_id);

      if (userDeleteError && !isMissingSchemaError(userDeleteError)) {
        console.warn('Legacy user delete skipped:', userDeleteError.code || userDeleteError.message);
      }
    }

    return NextResponse.json(
      { success: true, message: 'Student deleted successfully.' },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Delete student error:', error);
    return NextResponse.json(
      { error: 'Failed to delete student.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

// PUT /api/admin/students/[id] - Update a student
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Invalid student ID.' }, { status: 400 });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const coreUpdates: Record<string, unknown> = {};
    const extendedUpdates: Record<string, unknown> = {};

    if (body.full_name !== undefined) coreUpdates.full_name = String(body.full_name).trim();
    if (body.email !== undefined) coreUpdates.email = String(body.email).trim().toLowerCase();
    if (body.phone !== undefined) coreUpdates.phone = body.phone ? String(body.phone).trim() : null;
    if (body.country !== undefined) coreUpdates.country = body.country ? String(body.country).trim() : null;
    if (body.age !== undefined) {
      if (body.age === null || String(body.age).trim() === '') {
        coreUpdates.age = null;
      } else {
        const ageNum = parseInt(String(body.age), 10);
        if (Number.isNaN(ageNum) || ageNum < 3 || ageNum > 120) {
          return NextResponse.json({ error: 'Age must be between 3 and 120.' }, { status: 400 });
        }
        coreUpdates.age = ageNum;
      }
    }
    if (body.status !== undefined) {
      const normalizedStatus = String(body.status).trim().toLowerCase();
      if (!ALLOWED_STATUSES.has(normalizedStatus)) {
        return NextResponse.json({ error: 'Invalid student status.' }, { status: 400 });
      }
      coreUpdates.status = normalizedStatus;
      if (normalizedStatus === 'approved' || normalizedStatus === 'active') {
        extendedUpdates.approved_by = auth.admin.id;
        extendedUpdates.approved_at = new Date().toISOString();
      }
    }
    if (body.language !== undefined) {
      coreUpdates.language = body.language ? String(body.language).trim() : null;
    }
    if (body.guardian_name !== undefined) {
      coreUpdates.guardian_name = body.guardian_name ? String(body.guardian_name).trim() : null;
    }
    if (body.guardian_phone !== undefined) {
      coreUpdates.guardian_phone = body.guardian_phone ? String(body.guardian_phone).trim() : null;
    }

    if (body.city !== undefined) {
      extendedUpdates.city = body.city ? String(body.city).trim() : null;
    }
    if (body.full_address !== undefined) {
      extendedUpdates.full_address = body.full_address ? String(body.full_address).trim() : null;
    }
    if (body.guardian_relation !== undefined) {
      extendedUpdates.guardian_relation = body.guardian_relation
        ? String(body.guardian_relation).trim()
        : null;
    }
    if (body.preferred_timing !== undefined) {
      extendedUpdates.preferred_timing = body.preferred_timing
        ? String(body.preferred_timing).trim()
        : null;
    }
    if (body.academic_details !== undefined) {
      extendedUpdates.academic_details = body.academic_details
        ? String(body.academic_details).trim()
        : null;
    }

    const now = new Date().toISOString();
    const updates: Record<string, unknown> = {
      ...coreUpdates,
      ...extendedUpdates,
      updated_at: now,
    };

    let { data, error } = await supabaseAdmin
      .from('students')
      .update(updates)
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error && isMissingSchemaError(error)) {
      const retry = await supabaseAdmin
        .from('students')
        .update({ ...coreUpdates, updated_at: now })
        .eq('id', id)
        .select()
        .maybeSingle();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      if ((error as { code?: string }).code === '23505') {
        return NextResponse.json(
          { error: 'Another student already uses this email.' },
          { status: 409 }
        );
      }
      throw error;
    }

    if (!data) {
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
    }

    const [enriched] = await enrichLegacyRecords([data], 'student');
    return NextResponse.json(
      {
        success: true,
        student: enriched,
        message: 'Student updated successfully.',
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Update student error:', error);
    return NextResponse.json(
      { error: 'Failed to update student.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
