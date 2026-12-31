import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isValidUuid, requireAdmin } from '@/lib/admission/auth-server';
import {
  enrichLegacyRecords,
  isMissingSchemaError,
  normalizeSpecialization,
  normalizeStringArray,
} from '@/lib/admission/admin-records';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, private' };
const ALLOWED_STATUSES = new Set(['active', 'inactive', 'pending', 'suspended', 'approved', 'rejected']);

// GET /api/admin/teachers/[id] - Get single enriched teacher
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Invalid teacher ID.' }, { status: 400 });
  }

  try {
    const { data: teacher, error } = await supabaseAdmin
      .from('teachers')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error || !teacher) {
      return NextResponse.json({ error: 'Teacher not found.' }, { status: 404 });
    }

    const [enriched] = await enrichLegacyRecords([teacher], 'teacher');
    return NextResponse.json(
      { success: true, teacher: enriched },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('GET teacher error:', error);
    return NextResponse.json(
      { error: 'Failed to load teacher details.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

// PUT /api/admin/teachers/[id] - Update a teacher
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Invalid teacher ID.' }, { status: 400 });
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
    if (body.specialization !== undefined) {
      coreUpdates.specialization = normalizeSpecialization(body.specialization);
    }
    if (body.qualifications !== undefined) {
      coreUpdates.qualifications = body.qualifications ? String(body.qualifications).trim() : null;
    }
    if (body.status !== undefined) {
      const normalizedStatus = String(body.status).trim().toLowerCase();
      if (!ALLOWED_STATUSES.has(normalizedStatus)) {
        return NextResponse.json({ error: 'Invalid teacher status.' }, { status: 400 });
      }
      coreUpdates.status = normalizedStatus;
      if (normalizedStatus === 'approved' || normalizedStatus === 'active') {
        extendedUpdates.approved_by = auth.admin.id;
        extendedUpdates.approved_at = new Date().toISOString();
      }
    }

    if (body.qualification !== undefined) {
      extendedUpdates.qualification = body.qualification ? String(body.qualification).trim() : null;
    }
    if (body.country !== undefined) {
      extendedUpdates.country = body.country ? String(body.country).trim() : null;
    }
    if (body.experience_years !== undefined) {
      extendedUpdates.experience_years =
        body.experience_years !== null && String(body.experience_years).trim() !== ''
          ? String(body.experience_years).trim()
          : null;
    }
    if (body.languages_known !== undefined) {
      const langs = normalizeStringArray(body.languages_known);
      extendedUpdates.languages_known = langs.length > 0 ? langs : null;
    }
    if (body.bio !== undefined) {
      extendedUpdates.bio = body.bio ? String(body.bio).trim() : null;
    }

    const now = new Date().toISOString();
    let { data, error } = await supabaseAdmin
      .from('teachers')
      .update({ ...coreUpdates, ...extendedUpdates, updated_at: now })
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error && isMissingSchemaError(error)) {
      const retry = await supabaseAdmin
        .from('teachers')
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
          { error: 'Another teacher already uses this email.' },
          { status: 409 }
        );
      }
      throw error;
    }

    if (!data) {
      return NextResponse.json({ error: 'Teacher not found.' }, { status: 404 });
    }

    const [enriched] = await enrichLegacyRecords([data], 'teacher');
    return NextResponse.json(
      {
        success: true,
        teacher: enriched,
        message: 'Teacher updated successfully.',
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Update teacher error:', error);
    return NextResponse.json(
      { error: 'Failed to update teacher.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

// DELETE /api/admin/teachers/[id] - Delete a teacher
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Invalid teacher ID.' }, { status: 400 });
  }

  try {
    const { data: teacher, error: fetchError } = await supabaseAdmin
      .from('teachers')
      .select('id, user_id')
      .eq('id', id)
      .maybeSingle();

    if (fetchError || !teacher) {
      return NextResponse.json({ error: 'Teacher not found.' }, { status: 404 });
    }

    const { error: deleteError } = await supabaseAdmin
      .from('teachers')
      .delete()
      .eq('id', id);

    if (deleteError) {
      console.error('Error deleting teacher:', deleteError.code || deleteError.message);
      return NextResponse.json(
        { error: 'Failed to delete teacher.' },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { success: true, message: 'Teacher deleted successfully.' },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Delete teacher error:', error);
    return NextResponse.json(
      { error: 'Failed to delete teacher.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
