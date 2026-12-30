import { NextResponse } from 'next/server';
import { requireStudent } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

// GET /api/student/assignments - Returns empty list (assignments not in schema)
export async function GET(request: Request) {
  const auth = await requireStudent(request);
  if (auth.errorResponse) return auth.errorResponse;

  return NextResponse.json({
    assignments: [],
    message: 'Assignments feature not available yet.',
  });
}
