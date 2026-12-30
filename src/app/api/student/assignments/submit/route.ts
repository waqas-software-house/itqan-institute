import { NextResponse } from 'next/server';
import { requireStudent } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

// GET /api/student/assignments/submit - Placeholder (previous file was a stale teacher submissions copy-paste)
export async function GET(request: Request) {
  const auth = await requireStudent(request);
  if (auth.errorResponse) return auth.errorResponse;

  return NextResponse.json({
    submissions: [],
    message: 'Assignment submission API is not available yet.',
  });
}

// PUT /api/student/assignments/submit - Placeholder
export async function PUT(request: Request) {
  const auth = await requireStudent(request);
  if (auth.errorResponse) return auth.errorResponse;

  return NextResponse.json(
    { error: 'Assignment submission API is not available yet.' },
    { status: 501 }
  );
}
