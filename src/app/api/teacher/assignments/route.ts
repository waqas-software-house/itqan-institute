import { NextResponse } from 'next/server';
import { requireTeacher } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

// GET /api/teacher/assignments - Returns empty list (assignments not in schema)
export async function GET(request: Request) {
  const auth = await requireTeacher(request);
  if (auth.errorResponse) return auth.errorResponse;

  return NextResponse.json({
    assignments: [],
    message: 'Assignments feature not available yet.',
  });
}
