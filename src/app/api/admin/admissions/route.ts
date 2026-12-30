import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireAdmin } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';


// GET /api/admin/admissions - Get all admissions
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10', 10) || 10));
    const status = searchParams.get('status') || '';

    let query = supabaseAdmin
      .from('admissions')
      .select('*, students(full_name, email, phone, country, age, language, guardian_name, guardian_phone), courses(title)', { count: 'exact' })
      .order('applied_at', { ascending: false })
      .range((page - 1) * limit, page * limit - 1);

    if (status) query = query.eq('status', status);

    const { data, error, count } = await query;

    if (error) throw error;

    return NextResponse.json({
      admissions: data || [],
      total: count || 0,
      page,
      limit,
      totalPages: Math.ceil((count || 0) / limit)
    });

  } catch (error) {
    console.error('Admissions fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch admissions' },
      { status: 500 }
    );
  }
}

// PATCH /api/admin/admissions - Update admission status
export async function PATCH(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const { id, status, notes } = body;

    if (!id || !['pending', 'approved', 'rejected', 'deferred'].includes(status)) {
      return NextResponse.json({ error: 'Invalid admission update' }, { status: 400 });
    }

    const updateData: Record<string, unknown> = {
      status,
      reviewed_by: auth.admin.id,
      reviewed_at: new Date().toISOString()
    };
    if (typeof notes === 'string' && notes.trim()) updateData.notes = notes.trim();

    const { data, error } = await supabaseAdmin
      .from('admissions')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    // If approved, create enrollment
    if (status === 'approved') {
      await supabaseAdmin.from('enrollments').insert([{
        student_id: data.student_id,
        course_id: data.course_id,
        status: 'active',
        progress: 0
      }]);
    }

    return NextResponse.json({ success: true, admission: data });

  } catch (error: unknown) {
    console.error('Admission update error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to update admission';
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
