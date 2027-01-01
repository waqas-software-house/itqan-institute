import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isValidUuid, requireAdmin } from '@/lib/admission/auth-server';
import { getGlobalEntityStats } from '@/lib/admission/admin-records';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, private' };
const ALLOWED_STATUSES = new Set(['pending', 'under_review', 'approved', 'rejected', 'deferred']);

// GET /api/admin/admissions - Get legacy admissions with global counts
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10', 10) || 10));
    const status = (searchParams.get('status') || '').trim().toLowerCase();

    let query = supabaseAdmin
      .from('admissions')
      .select(
        '*, students(full_name, email, phone, country, age, language, guardian_name, guardian_phone), courses(title)',
        { count: 'exact' }
      )
      .order('applied_at', { ascending: false })
      .range((page - 1) * limit, page * limit - 1);

    if (status && ALLOWED_STATUSES.has(status)) {
      query = query.eq('status', status);
    }

    const [{ data, error, count }, stats] = await Promise.all([
      query,
      getGlobalEntityStats('admissions'),
    ]);

    if (error) throw error;
    const total = count || 0;

    return NextResponse.json(
      {
        admissions: data || [],
        total,
        filteredTotal: total,
        globalTotal: stats.total,
        stats,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Admissions fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch admissions' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

// PATCH /api/admin/admissions - Update legacy admission status without duplicate enrollments
export async function PATCH(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const { id, status, notes } = body as { id?: string; status?: string; notes?: string };
    if (!id || !isValidUuid(id) || !status || !ALLOWED_STATUSES.has(status)) {
      return NextResponse.json({ error: 'Invalid admission update' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const updateData: Record<string, unknown> = {
      status,
      reviewed_by: auth.admin.id,
      reviewed_at: now,
    };
    if (typeof notes === 'string' && notes.trim()) {
      updateData.notes = notes.trim().slice(0, 2000);
    }

    const { data, error } = await supabaseAdmin
      .from('admissions')
      .update(updateData)
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return NextResponse.json({ error: 'Admission record not found' }, { status: 404 });
    }

    // Prevent duplicate enrollments on approval
    if (status === 'approved' && data.student_id && data.course_id) {
      const { data: existingEnrollment } = await supabaseAdmin
        .from('enrollments')
        .select('id, status')
        .eq('student_id', data.student_id)
        .eq('course_id', data.course_id)
        .maybeSingle();

      if (existingEnrollment?.id) {
        if (existingEnrollment.status !== 'active') {
          await supabaseAdmin
            .from('enrollments')
            .update({ status: 'active', updated_at: now })
            .eq('id', existingEnrollment.id);
        }
      } else {
        const { data: course } = await supabaseAdmin
          .from('courses')
          .select('teacher_id')
          .eq('id', data.course_id)
          .maybeSingle();

        await supabaseAdmin.from('enrollments').insert({
          student_id: data.student_id,
          course_id: data.course_id,
          teacher_id: course?.teacher_id || null,
          status: 'active',
          enrolled_at: now,
          progress: 0,
        });
      }
    }

    return NextResponse.json({ success: true, admission: data }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('Admission update error:', error);
    return NextResponse.json(
      { error: 'Failed to update admission' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
