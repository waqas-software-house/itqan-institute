import { NextResponse } from 'next/server';
import { requireStudent } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

// GET /api/student/notifications/mark-all-read - Placeholder (previous file was a stale teacher submissions copy-paste)
export async function GET(request: Request) {
  const auth = await requireStudent(request);
  if (auth.errorResponse) return auth.errorResponse;

  return NextResponse.json({
    notifications: [],
    message: 'Notifications API is not available yet.',
  });
}

// PUT /api/student/notifications/mark-all-read - Placeholder
export async function PUT(request: Request) {
  const auth = await requireStudent(request);
  if (auth.errorResponse) return auth.errorResponse;

  return NextResponse.json(
    { error: 'Notifications API is not available yet.' },
    { status: 501 }
  );
}
