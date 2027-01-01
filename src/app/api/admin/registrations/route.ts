import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isValidUuid, requireAdmin, sanitizeFilterTerm } from '@/lib/admission/auth-server';
import {
  enrichLegacyRecords,
  findApplicationMatchesByNumber,
  getGlobalEntityStats,
  type EnrichedAdmissionData,
} from '@/lib/admission/admin-records';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, private' };
const ALLOWED_STATUSES = new Set(['pending', 'approved', 'rejected', 'inactive', 'suspended', 'under_review', 'deferred']);
const ALLOWED_ADMISSION_STATUSES = new Set([
  'pending',
  'under_review',
  'approved',
  'rejected',
  'deferred',
  'none',
]);

function compareNullableString(a: string | null | undefined, b: string | null | undefined, asc: boolean): number {
  const av = (a || '').trim().toLowerCase();
  const bv = (b || '').trim().toLowerCase();
  if (!av && !bv) return 0;
  if (!av) return 1;
  if (!bv) return -1;
  return asc ? av.localeCompare(bv) : bv.localeCompare(av);
}

function compareNullableDate(a: string | null | undefined, b: string | null | undefined, asc: boolean): number {
  const at = a ? Date.parse(a) : NaN;
  const bt = b ? Date.parse(b) : NaN;
  const aValid = !Number.isNaN(at);
  const bValid = !Number.isNaN(bt);
  if (!aValid && !bValid) return 0;
  if (!aValid) return 1;
  if (!bValid) return -1;
  return asc ? at - bt : bt - at;
}

// GET /api/admin/registrations - Get registrations enriched with verified UUID admission data
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10', 10) || 10));
    const status = (searchParams.get('status') || '').trim().toLowerCase();
    const userType = (searchParams.get('userType') || searchParams.get('type') || '').trim().toLowerCase();
    const admissionStatus = (searchParams.get('admissionStatus') || '').trim().toLowerCase();
    const search = sanitizeFilterTerm(searchParams.get('search') || '');
    const sortBy = (searchParams.get('sortBy') || 'created_at').trim();
    const sortDir = (searchParams.get('sortDir') || 'desc').trim().toLowerCase() === 'asc' ? 'asc' : 'desc';
    const asc = sortDir === 'asc';

    const needsInMemoryAdmissionOps =
      Boolean(admissionStatus && ALLOWED_ADMISSION_STATUSES.has(admissionStatus)) ||
      sortBy === 'applied_at' ||
      sortBy === 'course' ||
      sortBy === 'admission_status';

    const matchedAppRefs = search
      ? await findApplicationMatchesByNumber(
          search,
          userType === 'student' || userType === 'teacher' ? userType : undefined
        )
      : { userIds: [], studentIds: [], teacherIds: [] };

    const buildQuery = () => {
      let query = supabaseAdmin.from('registrations').select('*', { count: 'exact' });

      if (status && ALLOWED_STATUSES.has(status)) {
        query = query.eq('status', status);
      }

      if (userType === 'student' || userType === 'teacher') {
        query = query.eq('user_type', userType);
      }

      if (search) {
        const clauses = [
          `full_name.ilike.%${search}%`,
          `email.ilike.%${search}%`,
          `phone.ilike.%${search}%`,
        ];
        if (matchedAppRefs.userIds.length > 0) {
          clauses.push(`user_id.in.(${matchedAppRefs.userIds.join(',')})`);
        }
        query = query.or(clauses.join(','));
      }

      const dbOrderCol =
        sortBy === 'full_name' || sortBy === 'status' || sortBy === 'created_at'
          ? sortBy
          : 'created_at';
      return query.order(dbOrderCol, { ascending: asc });
    };

    if (needsInMemoryAdmissionOps) {
      const [{ data, error }, stats] = await Promise.all([
        buildQuery().range(0, 999),
        getGlobalEntityStats('registrations'),
      ]);
      if (error) throw error;

      let enriched = await enrichLegacyRecords(
        (data || []) as Array<
          Record<string, unknown> & {
            id: string;
            created_at?: string;
            full_name?: string;
            status?: string;
            admission?: EnrichedAdmissionData;
          }
        >,
        'registration'
      );

      if (admissionStatus && ALLOWED_ADMISSION_STATUSES.has(admissionStatus)) {
        enriched = enriched.filter((row) =>
          admissionStatus === 'none'
            ? !row.admission.has_application
            : row.admission.application_status === admissionStatus
        );
      }

      enriched.sort((a, b) => {
        if (sortBy === 'applied_at') {
          return compareNullableDate(a.admission.applied_at, b.admission.applied_at, asc);
        }
        if (sortBy === 'course') {
          return compareNullableString(
            a.admission.course_title || a.admission.specialization,
            b.admission.course_title || b.admission.specialization,
            asc
          );
        }
        if (sortBy === 'admission_status') {
          return compareNullableString(a.admission.application_status, b.admission.application_status, asc);
        }
        if (sortBy === 'full_name') {
          return compareNullableString(String(a.full_name || ''), String(b.full_name || ''), asc);
        }
        if (sortBy === 'status') {
          return compareNullableString(String(a.status || ''), String(b.status || ''), asc);
        }
        return compareNullableDate(
          a.admission.registration_date || a.created_at,
          b.admission.registration_date || b.created_at,
          asc
        );
      });

      const total = enriched.length;
      const start = (page - 1) * limit;
      const paged = enriched.slice(start, start + limit);
      const totalPages = Math.max(1, Math.ceil(total / limit));

      return NextResponse.json(
        {
          registrations: paged,
          total,
          filteredTotal: total,
          globalTotal: stats.total,
          stats,
          page,
          limit,
          totalPages,
          pagination: { total, page, limit, totalPages },
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const [{ data, error, count }, stats] = await Promise.all([
      buildQuery().range((page - 1) * limit, page * limit - 1),
      getGlobalEntityStats('registrations'),
    ]);
    if (error) throw error;

    const enriched = await enrichLegacyRecords(
      (data || []) as Array<Record<string, unknown> & { id: string }>,
      'registration'
    );
    const total = count || 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return NextResponse.json(
      {
        registrations: enriched,
        total,
        filteredTotal: total,
        globalTotal: stats.total,
        stats,
        page,
        limit,
        totalPages,
        pagination: { total, page, limit, totalPages },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Admin registrations fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch registrations.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

// POST /api/admin/registrations - Create a new registration
export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const raw = body as Record<string, unknown>;
    const allowedCreateKeys = new Set([
      'user_type',
      'full_name',
      'email',
      'phone',
      'country',
      'age',
      'language',
      'guardian_name',
      'guardian_phone',
      'preferred_timing',
      'course_id',
      'specialization',
      'qualifications',
      'experience_years',
      'bio',
      'admin_notes',
      'status',
    ]);
    const payload: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw)) {
      if (allowedCreateKeys.has(k)) payload[k] = v;
    }

    if (!payload.full_name || !payload.email) {
      return NextResponse.json(
        { error: 'Full name and email are required.' },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('registrations')
      .insert(payload)
      .select()
      .single();

    if (error) throw error;

    const [enriched] = await enrichLegacyRecords([data], 'registration');
    return NextResponse.json(
      { success: true, registration: enriched },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Registration creation error:', error);
    return NextResponse.json(
      { error: 'Failed to create registration.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

// PUT /api/admin/registrations - Update a registration
export async function PUT(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const { id, ...rawUpdates } = body as Record<string, unknown>;
    if (!id || typeof id !== 'string' || !isValidUuid(id)) {
      return NextResponse.json({ error: 'Valid registration ID is required.' }, { status: 400 });
    }

    const allowedKeys = new Set([
      'full_name',
      'email',
      'phone',
      'country',
      'age',
      'language',
      'guardian_name',
      'guardian_phone',
      'preferred_timing',
      'specialization',
      'qualifications',
      'experience_years',
      'bio',
      'admin_notes',
      'status',
    ]);
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    for (const [k, v] of Object.entries(rawUpdates)) {
      if (allowedKeys.has(k)) updates[k] = v;
    }

    const { data, error } = await supabaseAdmin
      .from('registrations')
      .update(updates)
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return NextResponse.json({ error: 'Registration not found.' }, { status: 404 });
    }

    const [enriched] = await enrichLegacyRecords([data], 'registration');
    return NextResponse.json(
      { success: true, registration: enriched },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Registration update error:', error);
    return NextResponse.json(
      { error: 'Failed to update registration.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

// DELETE /api/admin/registrations - Delete a registration
export async function DELETE(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id || !isValidUuid(id)) {
      return NextResponse.json({ error: 'Valid registration ID is required.' }, { status: 400 });
    }

    const { error } = await supabaseAdmin
      .from('registrations')
      .delete()
      .eq('id', id);

    if (error) throw error;

    return NextResponse.json(
      { success: true, message: 'Registration deleted successfully.' },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Registration deletion error:', error);
    return NextResponse.json(
      { error: 'Failed to delete registration.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
