import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireStudent, isValidUuid } from '@/lib/admission/auth-server';
import { isMissingSchemaError } from '@/lib/admission/admin-records';

export const dynamic = 'force-dynamic';

// GET /api/student/profile - Get student profile with accurate counts
export async function GET(request: Request) {
  const auth = await requireStudent(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const studentId = auth.user.studentId || auth.user.id;
    if (!isValidUuid(studentId)) {
      return NextResponse.json({ error: 'Student profile not found' }, { status: 404 });
    }

    const [{ data: student, error }, { count: coursesCount }, { count: certificatesCount }] =
      await Promise.all([
        supabaseAdmin
          .from('students')
          .select('*')
          .eq('id', studentId)
          .maybeSingle(),
        supabaseAdmin
          .from('enrollments')
          .select('*', { count: 'exact', head: true })
          .eq('student_id', studentId)
          .eq('status', 'active'),
        supabaseAdmin
          .from('certificates')
          .select('*', { count: 'exact', head: true })
          .eq('student_id', studentId),
      ]);

    if (error || !student) {
      return NextResponse.json({ error: 'Student profile not found' }, { status: 404 });
    }

    return NextResponse.json({
      profile: {
        ...student,
        courses_count: coursesCount ?? 0,
        certificates_count: certificatesCount ?? 0,
      },
    });
  } catch (error: unknown) {
    console.error('Profile fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch profile' }, { status: 500 });
  }
}

// PUT /api/student/profile - Update student profile with strict field validation
export async function PUT(request: Request) {
  const auth = await requireStudent(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const studentId = auth.user.studentId || auth.user.id;
    if (!isValidUuid(studentId)) {
      return NextResponse.json({ error: 'Student profile not found' }, { status: 404 });
    }

    const body = await request.json();
    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (body.full_name !== undefined) {
      if (typeof body.full_name !== 'string' || body.full_name.trim().length < 2) {
        return NextResponse.json(
          { error: 'Full name must be at least 2 characters' },
          { status: 400 }
        );
      }
      updates.full_name = body.full_name.trim().slice(0, 120);
    }

    if (body.phone !== undefined) {
      updates.phone =
        typeof body.phone === 'string' && body.phone.trim()
          ? body.phone.trim().slice(0, 40)
          : null;
    }

    if (body.country !== undefined) {
      updates.country =
        typeof body.country === 'string' && body.country.trim()
          ? body.country.trim().slice(0, 80)
          : null;
    }

    if (body.city !== undefined) {
      updates.city =
        typeof body.city === 'string' && body.city.trim()
          ? body.city.trim().slice(0, 80)
          : null;
    }

    if (body.language !== undefined) {
      updates.language =
        typeof body.language === 'string' && body.language.trim()
          ? body.language.trim().slice(0, 40)
          : null;
    }

    if (body.age !== undefined) {
      if (body.age === null || body.age === '') {
        updates.age = null;
      } else {
        const parsedAge = Number(body.age);
        if (!Number.isInteger(parsedAge) || parsedAge < 3 || parsedAge > 120) {
          return NextResponse.json(
            { error: 'Age must be a whole number between 3 and 120' },
            { status: 400 }
          );
        }
        updates.age = parsedAge;
      }
    }

    if (body.avatar_url !== undefined) {
      if (body.avatar_url === null || body.avatar_url === '') {
        updates.avatar_url = null;
      } else if (
        typeof body.avatar_url === 'string' &&
        /^https?:\/\//i.test(body.avatar_url.trim())
      ) {
        updates.avatar_url = body.avatar_url.trim().slice(0, 500);
      } else {
        return NextResponse.json({ error: 'Invalid avatar URL' }, { status: 400 });
      }
    }

    let { data: updatedStudent, error } = await supabaseAdmin
      .from('students')
      .update(updates)
      .eq('id', studentId)
      .select()
      .maybeSingle();

    // Legacy schemas may not have `city` on `students`
    if (error && 'city' in updates && isMissingSchemaError(error)) {
      const { city: _ignored, ...fallbackUpdates } = updates;
      const retry = await supabaseAdmin
        .from('students')
        .update(fallbackUpdates)
        .eq('id', studentId)
        .select()
        .maybeSingle();
      updatedStudent = retry.data;
      error = retry.error;
    }

    if (error) throw error;
    if (!updatedStudent) {
      return NextResponse.json({ error: 'Student profile not found' }, { status: 404 });
    }

    if (typeof updates.full_name === 'string') {
      await supabaseAdmin
        .from('users')
        .update({ full_name: updates.full_name })
        .eq('id', auth.user.id);
    }

    return NextResponse.json({
      success: true,
      profile: updatedStudent,
      message: 'Profile updated successfully',
    });
  } catch (error: unknown) {
    console.error('Profile update error:', error);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}
