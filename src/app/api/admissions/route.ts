import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admission/auth-server';

export const dynamic = 'force-dynamic';

// GET /api/admissions - Placeholder (previous file was a stale teacher submissions copy-paste)
// Active admission endpoints are POST /api/admissions/submit and POST /api/admissions/upload.
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  return NextResponse.json(
    { error: 'Use GET /api/admin/applications/ to list admissions.' },
    { status: 410 }
  );
}
