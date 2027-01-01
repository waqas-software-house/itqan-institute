import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isValidUuid, requireAdmin } from '@/lib/admission/auth-server';
import { getGlobalApplicationStats, getGlobalEntityStats } from '@/lib/admission/admin-records';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, private' };

/**
 * Safely ensures a student enrollment exists without creating duplicates.
 * Never merges user identities by email.
 */
async function ensureEnrollment(studentId: string, courseId: string, nowIso: string): Promise<void> {
  if (!isValidUuid(studentId) || !isValidUuid(courseId)) return;

  const { data: existing } = await supabaseAdmin
    .from('enrollments')
    .select('id, status')
    .eq('student_id', studentId)
    .eq('course_id', courseId)
    .maybeSingle();

  if (existing?.id) {
    if (existing.status !== 'active') {
      await supabaseAdmin
        .from('enrollments')
        .update({ status: 'active', updated_at: nowIso })
        .eq('id', existing.id);
    }
    return;
  }

  const { data: course } = await supabaseAdmin
    .from('courses')
    .select('teacher_id')
    .eq('id', courseId)
    .maybeSingle();

  await supabaseAdmin.from('enrollments').insert({
    student_id: studentId,
    course_id: courseId,
    teacher_id: course?.teacher_id || null,
    status: 'active',
    enrolled_at: nowIso,
    progress: 0,
  });
}

// POST /api/admin/approve - Approve or reject a student or teacher without email auto-merging
export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const { userId, userType, action, adminNotes } = body as {
      userId?: string;
      userType?: string;
      action?: string;
      adminNotes?: string;
    };
    const adminId = auth.admin.id;

    if (!userId || !isValidUuid(userId) || !userType || !action) {
      return NextResponse.json(
        { error: 'Missing or invalid required fields: userId (UUID), userType, action' },
        { status: 400 }
      );
    }

    if (userType !== 'student' && userType !== 'teacher') {
      return NextResponse.json(
        { error: 'Invalid userType. Must be "student" or "teacher"' },
        { status: 400 }
      );
    }

    if (action !== 'approve' && action !== 'reject') {
      return NextResponse.json(
        { error: 'Invalid action. Must be "approve" or "reject"' },
        { status: 400 }
      );
    }

    const targetStatus = action === 'approve' ? 'approved' : 'rejected';
    const notesText = typeof adminNotes === 'string' ? adminNotes.trim().slice(0, 2000) : null;
    const now = new Date().toISOString();

    // 1. Check if this record is linked (by verified UUID FK only) to `public.applications`.
    //    If so, delegate atomically to `process_admission_decision()`.
    const fkCol = userType === 'student' ? 'student_record_id' : 'teacher_record_id';
    const { data: linkedApp } = await supabaseAdmin
      .from('applications')
      .select('id')
      .eq('applicant_type', userType)
      .or(`${fkCol}.eq.${userId},user_id.eq.${userId}`)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (linkedApp?.id) {
      const { data: rpcResult, error: rpcError } = await supabaseAdmin.rpc(
        'process_admission_decision',
        {
          p_application_id: linkedApp.id,
          p_new_status: targetStatus,
          p_reviewer_id: adminId,
          p_admin_notes: notesText,
        }
      );

      if (rpcError) {
        const msg = String(rpcError.message || '');
        if (rpcError.code === '23505' || /CONFLICT|already exists/i.test(msg)) {
          return NextResponse.json(
            {
              error:
                'Approval blocked due to an existing account conflict. Resolve manually without email merging.',
            },
            { status: 409, headers: NO_STORE_HEADERS }
          );
        }
        console.error('[admin/approve] process_admission_decision error:', rpcError.message);
        return NextResponse.json(
          { error: 'Failed to process admission decision.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      return NextResponse.json(
        {
          success: true,
          message: `${userType === 'student' ? 'Student' : 'Teacher'} ${targetStatus} successfully`,
          result: rpcResult,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // 2. Unlinked legacy record flow (NO email auto-merge, NO password_hash copying)
    if (userType === 'student') {
      const { data: student, error: findErr } = await supabaseAdmin
        .from('students')
        .select('id, user_id, status')
        .eq('id', userId)
        .maybeSingle();

      if (findErr) throw findErr;

      if (!student) {
        const { data: updatedUser, error: userError } = await supabaseAdmin
          .from('users')
          .update({
            is_approved: action === 'approve',
            is_active: action === 'approve',
            approved_by: adminId,
            approved_at: action === 'approve' ? now : null,
            updated_at: now,
          })
          .eq('id', userId)
          .eq('role', 'student')
          .select('id, full_name, email, role, is_active, is_approved, approved_at')
          .maybeSingle();

        if (userError) throw userError;
        if (!updatedUser) {
          return NextResponse.json({ error: 'Student not found' }, { status: 404 });
        }

        return NextResponse.json(
          {
            success: true,
            message: `Student ${targetStatus} successfully`,
            user: updatedUser,
          },
          { headers: NO_STORE_HEADERS }
        );
      }

      const { data: updatedStudent, error: updateErr } = await supabaseAdmin
        .from('students')
        .update({
          status: action === 'approve' ? 'active' : 'rejected',
          approved_by: adminId,
          approved_at: action === 'approve' ? now : null,
          updated_at: now,
        })
        .eq('id', student.id)
        .select()
        .single();

      if (updateErr) throw updateErr;

      // Only update an explicitly UUID-linked legacy user — NEVER match/merge by email
      if (student.user_id && isValidUuid(student.user_id)) {
        await supabaseAdmin
          .from('users')
          .update({
            is_active: action === 'approve',
            is_approved: action === 'approve',
            approved_by: action === 'approve' ? adminId : null,
            approved_at: action === 'approve' ? now : null,
            updated_at: now,
          })
          .eq('id', student.user_id)
          .eq('role', 'student');
      }

      if (action === 'approve') {
        const { data: pendingAdmissions } = await supabaseAdmin
          .from('admissions')
          .select('id, course_id')
          .eq('student_id', student.id)
          .in('status', ['pending', 'under_review']);

        for (const adm of pendingAdmissions || []) {
          await supabaseAdmin
            .from('admissions')
            .update({
              status: 'approved',
              reviewed_by: adminId,
              reviewed_at: now,
              updated_at: now,
            })
            .eq('id', adm.id);

          if (adm.course_id) {
            await ensureEnrollment(student.id, adm.course_id, now);
          }
        }
      }

      return NextResponse.json(
        {
          success: true,
          message: `Student ${targetStatus} successfully`,
          user: updatedStudent,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // Teacher legacy flow
    const { data: teacher, error: findTeacherErr } = await supabaseAdmin
      .from('teachers')
      .select('id, user_id, status')
      .eq('id', userId)
      .maybeSingle();

    if (findTeacherErr) throw findTeacherErr;

    if (!teacher) {
      const { data: updatedUser, error: userError } = await supabaseAdmin
        .from('users')
        .update({
          is_approved: action === 'approve',
          is_active: action === 'approve',
          approved_by: adminId,
          approved_at: action === 'approve' ? now : null,
          updated_at: now,
        })
        .eq('id', userId)
        .eq('role', 'teacher')
        .select('id, full_name, email, role, is_active, is_approved, approved_at')
        .maybeSingle();

      if (userError) throw userError;
      if (!updatedUser) {
        return NextResponse.json({ error: 'Teacher not found' }, { status: 404 });
      }

      return NextResponse.json(
        {
          success: true,
          message: `Teacher ${targetStatus} successfully`,
          user: updatedUser,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const { data: updatedTeacher, error: updateTeacherErr } = await supabaseAdmin
      .from('teachers')
      .update({
        status: action === 'approve' ? 'active' : 'rejected',
        approved_by: adminId,
        approved_at: action === 'approve' ? now : null,
        updated_at: now,
      })
      .eq('id', teacher.id)
      .select()
      .single();

    if (updateTeacherErr) throw updateTeacherErr;

    if (teacher.user_id && isValidUuid(teacher.user_id)) {
      await supabaseAdmin
        .from('users')
        .update({
          is_active: action === 'approve',
          is_approved: action === 'approve',
          approved_by: action === 'approve' ? adminId : null,
          approved_at: action === 'approve' ? now : null,
          updated_at: now,
        })
        .eq('id', teacher.user_id)
        .eq('role', 'teacher');
    }

    return NextResponse.json(
      {
        success: true,
        message: `Teacher ${targetStatus} successfully`,
        user: updatedTeacher,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Approval error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

// GET /api/admin/approve - Get pending approvals with global counts
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const userType = searchParams.get('userType') || 'all';

    const result: Record<string, unknown> = {};

    const [appStats, studentStats, teacherStats] = await Promise.all([
      getGlobalApplicationStats(),
      getGlobalEntityStats('students'),
      getGlobalEntityStats('teachers'),
    ]);

    if (userType === 'all' || userType === 'student') {
      const { data: pendingStudents, error: studentsError } = await supabaseAdmin
        .from('students')
        .select('id, user_id, full_name, email, phone, country, city, full_address, age, academic_details, created_at, status')
        .eq('status', 'pending')
        .order('created_at', { ascending: true });

      if (!studentsError) {
        result.pendingStudents = pendingStudents || [];
      }
    }

    if (userType === 'all' || userType === 'teacher') {
      const { data: pendingTeachers, error: teachersError } = await supabaseAdmin
        .from('teachers')
        .select('id, user_id, full_name, email, specialization, qualifications, created_at, status')
        .eq('status', 'pending')
        .order('created_at', { ascending: true });

      if (!teachersError) {
        result.pendingTeachers = pendingTeachers || [];
      }
    }

    const { data: unapprovedUsers, error: usersError } = await supabaseAdmin
      .from('users')
      .select('id, full_name, email, role, is_approved, created_at')
      .eq('is_approved', false)
      .order('created_at', { ascending: true });

    if (!usersError) {
      result.unapprovedUsers = unapprovedUsers || [];
    }

    result.stats = {
      applications: appStats,
      students: studentStats,
      teachers: teacherStats,
    };

    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('Pending approvals fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch pending approvals' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
