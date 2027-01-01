import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireAdmin, sanitizeFilterTerm } from '@/lib/admission/auth-server';
import {
  enrichApplications,
  enrichLegacyRecords,
  getGlobalApplicationStats,
  isMissingSchemaError,
  type ApplicationRow,
} from '@/lib/admission/admin-records';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, private' };

// GET /api/admin/enhanced-approvals - Unified approvals endpoint without N+1 broken legacy queries
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const status = (searchParams.get('status') || '').trim().toLowerCase();
    const role = (searchParams.get('role') || '').trim().toLowerCase();
    const search = sanitizeFilterTerm(searchParams.get('search') || '');

    // Primary authoritative source: `public.applications`
    let appQuery = supabaseAdmin
      .from('applications')
      .select('*')
      .order('created_at', { ascending: false });

    if (status && status !== 'all') {
      if (status === 'flagged') {
        appQuery = appQuery.eq('is_flagged', true);
      } else if (['pending', 'under_review', 'approved', 'rejected', 'deferred'].includes(status)) {
        appQuery = appQuery.eq('status', status);
      }
    }

    if (role && (role === 'student' || role === 'teacher')) {
      appQuery = appQuery.eq('applicant_type', role);
    }

    if (search) {
      appQuery = appQuery.or(
        `full_name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%,application_number.ilike.%${search}%`
      );
    }

    const [{ data: appRows, error: appErr }, globalStats] = await Promise.all([
      appQuery,
      getGlobalApplicationStats(),
    ]);

    if (!appErr) {
      const enriched = await enrichApplications((appRows || []) as ApplicationRow[], {
        includeEducation: true,
      });
      return NextResponse.json(
        {
          success: true,
          source: 'applications',
          applications: enriched,
          count: enriched.length,
          stats: globalStats,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (!isMissingSchemaError(appErr)) {
      throw appErr;
    }

    // Graceful pre-migration fallback using bulk UUID enrichment (no N+1 .single() calls)
    const fetchLegacy = async (table: 'students' | 'teachers') => {
      if (role && role !== 'all' && role !== (table === 'students' ? 'student' : 'teacher')) {
        return [];
      }
      let q = supabaseAdmin.from(table).select('*').order('created_at', { ascending: false });
      if (status && status !== 'all') {
        q = status === 'flagged' ? q.eq('is_flagged', true) : q.eq('status', status);
      }
      if (search) {
        q = q.or(`full_name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`);
      }
      const { data, error } = await q;
      if (error) return [];
      return enrichLegacyRecords(
        (data || []) as Array<Record<string, unknown> & { id: string }>,
        table === 'students' ? 'student' : 'teacher'
      );
    };

    const [students, teachers] = await Promise.all([
      fetchLegacy('students'),
      fetchLegacy('teachers'),
    ]);

    const combined = [
      ...students.map((s) => ({ ...s, applicant_type: 'student' })),
      ...teachers.map((t) => ({ ...t, applicant_type: 'teacher' })),
    ].sort((a, b) => {
      const at = Date.parse(String((a as { created_at?: string }).created_at || '')) || 0;
      const bt = Date.parse(String((b as { created_at?: string }).created_at || '')) || 0;
      return bt - at;
    });

    return NextResponse.json(
      {
        success: true,
        source: 'legacy_fallback',
        applications: combined,
        count: combined.length,
        stats: globalStats,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Enhanced approvals GET error:', error);
    return NextResponse.json(
      { error: 'Failed to load applications' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
