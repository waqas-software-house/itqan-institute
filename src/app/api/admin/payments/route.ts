import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isValidUuid, requireAdmin, sanitizeFilterTerm } from '@/lib/admission/auth-server';
import { getPaymentSummaryStats } from '@/lib/admission/admin-records';
import { APP_TIMEZONE, getCurrentMonthBoundsUtc } from '@/lib/timezone';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, private' };
const ALLOWED_PAYMENT_STATUSES = new Set(['paid', 'completed', 'pending', 'failed', 'refunded']);

// GET /api/admin/payments - Get paginated payments with student/course joins and global revenue totals
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10', 10) || 10));
    const status = (searchParams.get('status') || '').trim().toLowerCase();
    const method = (searchParams.get('method') || '').trim().toLowerCase();
    const studentId = (searchParams.get('studentId') || '').trim();
    const search = sanitizeFilterTerm(searchParams.get('search') || '');

    let query = supabaseAdmin
      .from('payments')
      .select('*, students(full_name, email), courses(title)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range((page - 1) * limit, page * limit - 1);

    if (status && ALLOWED_PAYMENT_STATUSES.has(status)) {
      query = query.eq('status', status);
    }
    if (method) {
      query = query.eq('method', method);
    }
    if (studentId) {
      if (!isValidUuid(studentId)) {
        return NextResponse.json({ error: 'Invalid student ID' }, { status: 400 });
      }
      query = query.eq('student_id', studentId);
    }
    if (search) {
      query = query.or(`transaction_id.ilike.%${search}%,invoice_number.ilike.%${search}%`);
    }

    const monthBounds = getCurrentMonthBoundsUtc(new Date(), APP_TIMEZONE);
    const [{ data, error, count }, summaryStats] = await Promise.all([
      query,
      getPaymentSummaryStats(monthBounds),
    ]);

    if (error) throw error;

    const normalized = (data || []).map((row) => {
      const student = Array.isArray(row.students) ? row.students[0] : row.students;
      const course = Array.isArray(row.courses) ? row.courses[0] : row.courses;
      const amount = Number(row.amount);
      return {
        ...row,
        amount: Number.isFinite(amount) ? amount : 0,
        currency: row.currency || 'USD',
        payment_method: row.payment_method || row.method || 'other',
        method: row.method || row.payment_method || 'other',
        student_name: student?.full_name || row.student_name || null,
        student_email: student?.email || row.student_email || null,
        course_name: course?.title || row.course_name || null,
        course_title: course?.title || null,
        invoice_number: row.invoice_number || row.transaction_id || String(row.id || '').slice(0, 8),
      };
    });

    const total = count || 0;

    return NextResponse.json(
      {
        payments: normalized,
        total,
        filteredTotal: total,
        globalTotal: summaryStats.totalCount,
        stats: summaryStats,
        timezone: APP_TIMEZONE,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Payments fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch payments' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

// POST /api/admin/payments - Create new payment
export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const { student_id, course_id, amount, method, status, transaction_id } = body as Record<string, unknown>;
    if (typeof student_id !== 'string' || !isValidUuid(student_id)) {
      return NextResponse.json({ error: 'Valid student_id is required' }, { status: 400 });
    }
    if (course_id && (typeof course_id !== 'string' || !isValidUuid(course_id))) {
      return NextResponse.json({ error: 'Invalid course_id' }, { status: 400 });
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 0) {
      return NextResponse.json({ error: 'Valid non-negative amount is required' }, { status: 400 });
    }

    const normalizedStatus =
      typeof status === 'string' && ALLOWED_PAYMENT_STATUSES.has(status.toLowerCase())
        ? status.toLowerCase()
        : 'pending';

    const { data, error } = await supabaseAdmin
      .from('payments')
      .insert([
        {
          student_id,
          course_id: course_id || null,
          amount: numericAmount,
          method: typeof method === 'string' && method.trim() ? method.trim() : 'other',
          status: normalizedStatus,
          transaction_id: typeof transaction_id === 'string' && transaction_id.trim() ? transaction_id.trim() : null,
          paid_at: normalizedStatus === 'paid' || normalizedStatus === 'completed' ? new Date().toISOString() : null,
        },
      ])
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, payment: data }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('Payment creation error:', error);
    return NextResponse.json(
      { error: 'Failed to create payment' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
