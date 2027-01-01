import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireAdmin, sanitizeFilterTerm } from '@/lib/admission/auth-server';
import {
  enrichLegacyRecords,
  findApplicationMatchesByNumber,
  getGlobalEntityStats,
  isMissingSchemaError,
  normalizeSpecialization,
  normalizeStringArray,
  type EnrichedAdmissionData,
} from '@/lib/admission/admin-records';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, private' };
const ALLOWED_STATUSES = new Set(['active', 'inactive', 'pending', 'suspended', 'approved', 'rejected']);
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

// GET /api/admin/teachers - Get all teachers enriched with verified UUID admission data
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10', 10) || 10));
    const status = (searchParams.get('status') || '').trim().toLowerCase();
    const admissionStatus = (searchParams.get('admissionStatus') || '').trim().toLowerCase();
    const search = sanitizeFilterTerm(searchParams.get('search') || '');
    const sortBy = (searchParams.get('sortBy') || 'created_at').trim();
    const sortDir = (searchParams.get('sortDir') || 'desc').trim().toLowerCase() === 'asc' ? 'asc' : 'desc';
    const asc = sortDir === 'asc';

    const needsInMemoryAdmissionOps =
      Boolean(admissionStatus && ALLOWED_ADMISSION_STATUSES.has(admissionStatus)) ||
      sortBy === 'applied_at' ||
      sortBy === 'admission_status' ||
      sortBy === 'specialization';

    const matchedAppRefs = search
      ? await findApplicationMatchesByNumber(search, 'teacher')
      : { userIds: [], studentIds: [], teacherIds: [] };

    const buildQuery = () => {
      let query = supabaseAdmin.from('teachers').select('*', { count: 'exact' });

      if (status && ALLOWED_STATUSES.has(status)) {
        query = query.eq('status', status);
      }

      if (search) {
        const clauses = [
          `full_name.ilike.%${search}%`,
          `email.ilike.%${search}%`,
          `specialization.ilike.%${search}%`,
        ];
        if (matchedAppRefs.teacherIds.length > 0) {
          clauses.push(`id.in.(${matchedAppRefs.teacherIds.join(',')})`);
        }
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
        getGlobalEntityStats('teachers'),
      ]);
      if (error) throw error;

      let enriched = await enrichLegacyRecords(
        (data || []) as Array<
          Record<string, unknown> & {
            id: string;
            created_at?: string;
            full_name?: string;
            status?: string;
            specialization?: string | string[] | null;
            admission?: EnrichedAdmissionData;
          }
        >,
        'teacher'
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
        if (sortBy === 'admission_status') {
          return compareNullableString(a.admission.application_status, b.admission.application_status, asc);
        }
        if (sortBy === 'specialization') {
          return compareNullableString(a.admission.specialization, b.admission.specialization, asc);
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

      return NextResponse.json(
        {
          teachers: paged,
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
    }

    const [{ data, error, count }, stats] = await Promise.all([
      buildQuery().range((page - 1) * limit, page * limit - 1),
      getGlobalEntityStats('teachers'),
    ]);
    if (error) throw error;

    const enriched = await enrichLegacyRecords(
      (data || []) as Array<Record<string, unknown> & { id: string }>,
      'teacher'
    );
    const total = count || 0;

    return NextResponse.json(
      {
        teachers: enriched,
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
    console.error('Admin teachers fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch teachers.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

// POST /api/admin/teachers - Create a new teacher
export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const full_name = String(body.full_name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    if (!full_name || !email || !email.includes('@')) {
      return NextResponse.json(
        { error: 'Valid full name and email are required.' },
        { status: 400 }
      );
    }

    const status = ALLOWED_STATUSES.has(String(body.status || '').toLowerCase())
      ? String(body.status).toLowerCase()
      : 'pending';

    const specialization = normalizeSpecialization(body.specialization);
    const languagesKnown = normalizeStringArray(body.languages_known);

    const payload: Record<string, unknown> = {
      email,
      full_name,
      phone: body.phone ? String(body.phone).trim() : null,
      country: body.country ? String(body.country).trim() : null,
      specialization,
      qualification: body.qualification
        ? String(body.qualification).trim()
        : body.qualifications
          ? String(body.qualifications).trim()
          : null,
      qualifications: body.qualifications ? String(body.qualifications).trim() : null,
      experience_years:
        body.experience_years !== undefined &&
        body.experience_years !== null &&
        String(body.experience_years).trim() !== ''
          ? String(body.experience_years).trim()
          : null,
      languages_known: languagesKnown.length > 0 ? languagesKnown : null,
      bio: body.bio ? String(body.bio).trim() : null,
      status,
    };

    let { data: teacher, error } = await supabaseAdmin
      .from('teachers')
      .insert([payload])
      .select()
      .single();

    if (error && isMissingSchemaError(error)) {
      const retry = await supabaseAdmin
        .from('teachers')
        .insert([
          {
            email,
            full_name,
            specialization,
            qualifications: payload.qualifications,
            status,
          },
        ])
        .select()
        .single();
      teacher = retry.data;
      error = retry.error;
    }

    if (error) {
      if ((error as { code?: string }).code === '23505') {
        return NextResponse.json(
          { error: 'A teacher with this email already exists.' },
          { status: 409 }
        );
      }
      throw error;
    }

    const [enriched] = await enrichLegacyRecords([teacher], 'teacher');
    return NextResponse.json(
      { success: true, teacher: enriched },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Teacher creation error:', error);
    return NextResponse.json(
      { error: 'Failed to create teacher.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
