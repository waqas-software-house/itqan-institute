import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireStudent } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

// GET /api/student/certificates - Get student certificates
export async function GET(request: Request) {
  const auth = await requireStudent(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { data: certificates, error } = await supabaseAdmin
      .from('certificates')
      .select('*, courses(title)')
      .eq('student_id', auth.user.studentId || auth.user.id)
      .order('issued_at', { ascending: false });

    if (error) throw error;

    return NextResponse.json({
      certificates: certificates || [],
      count: certificates?.length || 0,
    });
  } catch (error: unknown) {
    console.error('Certificates fetch error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch certificates';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
