import { NextResponse } from 'next/server';
import { requireTeacher } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

// GET /api/teacher/submissions - Returns empty list (submissions not in schema)
export async function GET(request: Request) {
  const auth = await requireTeacher(request);
  if (auth.errorResponse) return auth.errorResponse;

  return NextResponse.json({
    submissions: [],
    message: 'Submissions feature not available yet.',
  });
}

// PUT /api/teacher/submissions - Placeholder for grading
export async function PUT(request: Request) {
  const auth = await requireTeacher(request);
  if (auth.errorResponse) return auth.errorResponse;

  return NextResponse.json(
    { error: 'Submissions feature not available yet.' },
    { status: 501 }
  );
}
