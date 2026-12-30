import { NextResponse } from 'next/server';
import { requireTeacher } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

// GET /api/teacher/announcements - Placeholder (previous file was a stale submissions copy-paste)
export async function GET(request: Request) {
  const auth = await requireTeacher(request);
  if (auth.errorResponse) return auth.errorResponse;

  return NextResponse.json({
    announcements: [],
    submissions: [],
    message: 'Announcements API is not available yet.',
  });
}

// PUT /api/teacher/announcements - Placeholder
export async function PUT(request: Request) {
  const auth = await requireTeacher(request);
  if (auth.errorResponse) return auth.errorResponse;

  return NextResponse.json(
    { error: 'Announcements API is not available yet.' },
    { status: 501 }
  );
}
