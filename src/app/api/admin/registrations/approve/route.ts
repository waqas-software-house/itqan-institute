import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isValidUuid, requireAdmin } from '@/lib/admission/auth-server';
import { isMissingSchemaError } from '@/lib/admission/admin-records';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, private' };

// POST /api/admin/registrations/approve - Approve or reject a registration atomically
export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  const adminUserId = auth.admin.id;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const { id, action, adminNotes } = body as {
      id?: string;
      action?: string;
      adminNotes?: string;
    };

    if (!id || !isValidUuid(id)) {
      return NextResponse.json({ error: 'Valid registration ID is required.' }, { status: 400 });
    }

    if (!action || !['approve', 'reject'].includes(action)) {
      return NextResponse.json({ error: 'Action must be approve or reject.' }, { status: 400 });
    }

    const { data: registration, error: regError } = await supabaseAdmin
      .from('registrations')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (regError || !registration) {
      return NextResponse.json({ error: 'Registration not found.' }, { status: 404 });
    }

    const now = new Date().toISOString();
    const newStatus = action === 'approve' ? 'approved' : 'rejected';
    const notesText = typeof adminNotes === 'string' ? adminNotes.trim() : '';

    // 1. Check if a UUID-linked `applications` row exists (STRICT UUID match — NEVER by email).
    if (registration.user_id && isValidUuid(registration.user_id)) {
      const { data: linkedApp, error: linkedAppErr } = await supabaseAdmin
        .from('applications')
        .select('id')
        .eq('user_id', registration.user_id)
        .eq('applicant_type', registration.user_type)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (linkedAppErr && !isMissingSchemaError(linkedAppErr)) {
        console.warn('[registrations/approve] linked app lookup:', linkedAppErr.code || linkedAppErr.message);
      }

      if (linkedApp?.id) {
        const { data: rpcResult, error: rpcError } = await supabaseAdmin.rpc(
          'process_admission_decision',
          {
            p_application_id: linkedApp.id,
            p_status: newStatus,
            p_admin_notes: notesText,
            p_reviewer_auth_id: adminUserId,
          }
        );

        if (rpcError && !isMissingSchemaError(rpcError)) {
          return NextResponse.json(
            {
              error: 'Approval workflow failed and all changes were rolled back.',
              code: 'APPROVAL_TRANSACTION_FAILED',
            },
            { status: 500, headers: NO_STORE_HEADERS }
          );
        }

        const result = rpcResult as {
          conflict?: boolean;
          accountConflict?: boolean;
          conflictCode?: string;
          warnings?: string[];
        } | null;

        if (result?.conflict || result?.accountConflict) {
          return NextResponse.json(
            {
              success: false,
              error:
                result.warnings?.[0] ||
                'Approval blocked due to an existing account with this email. No changes were applied.',
              code: result.conflictCode || 'ACCOUNT_EMAIL_CONFLICT',
              accountConflict: true,
            },
            { status: 409, headers: NO_STORE_HEADERS }
          );
        }

        // Sync registration status to match the committed application decision
        const { data: updatedRegistration, error: syncErr } = await supabaseAdmin
          .from('registrations')
          .update({
            status: newStatus,
            reviewed_by: adminUserId,
            reviewed_at: now,
            admin_notes: notesText || null,
          })
          .eq('id', id)
          .select()
          .single();

        if (syncErr) {
          console.error('Registration sync error:', syncErr.code || syncErr.message);
          return NextResponse.json(
            { error: 'Application decision succeeded, but registration row failed to sync.' },
            { status: 500, headers: NO_STORE_HEADERS }
          );
        }

        return NextResponse.json(
          {
            success: true,
            message: `Registration ${newStatus} successfully.`,
            registration: updatedRegistration,
          },
          { headers: NO_STORE_HEADERS }
        );
      }
    }

    // 2. Unlinked legacy registration flow: check conflicts BEFORE updating registration status.
    const targetTable = registration.user_type === 'student' ? 'students' : 'teachers';
    if (action === 'approve' && (registration.user_type === 'student' || registration.user_type === 'teacher')) {
      let existingByUserId: { id: string } | null = null;
      if (registration.user_id && isValidUuid(registration.user_id)) {
        const { data } = await supabaseAdmin
          .from(targetTable)
          .select('id')
          .eq('user_id', registration.user_id)
          .maybeSingle();
        existingByUserId = data;
      }

      if (!existingByUserId && registration.email) {
        const { data: emailConflict } = await supabaseAdmin
          .from(targetTable)
          .select('id')
          .ilike('email', String(registration.email).trim())
          .maybeSingle();

        if (emailConflict) {
          return NextResponse.json(
            {
              success: false,
              error: `A ${registration.user_type} record with this email already exists and is not linked by UUID. No changes were applied.`,
              code: 'ACCOUNT_EMAIL_CONFLICT',
              accountConflict: true,
            },
            { status: 409, headers: NO_STORE_HEADERS }
          );
        }
      }

      if (!existingByUserId) {
        const insertPayload: Record<string, unknown> =
          registration.user_type === 'student'
            ? {
                user_id: registration.user_id || null,
                full_name: registration.full_name,
                email: registration.email,
                phone: registration.phone,
                country: registration.country,
                age: registration.age,
                language: registration.language || 'en',
                guardian_name: registration.guardian_name,
                guardian_phone: registration.guardian_phone,
                status: 'active',
                approved_by: adminUserId,
                approved_at: now,
              }
            : {
                user_id: registration.user_id || null,
                full_name: registration.full_name,
                email: registration.email,
                phone: registration.phone,
                country: registration.country,
                qualification: registration.qualification || registration.qualifications || null,
                qualifications: registration.qualifications || null,
                experience_years: registration.experience_years ?? null,
                bio: registration.bio || null,
                specialization: registration.specialization || null,
                languages_known: registration.languages_known || null,
                status: 'active',
                approved_by: adminUserId,
                approved_at: now,
              };

        const { error: createError } = await supabaseAdmin
          .from(targetTable)
          .insert(insertPayload);

        if (createError) {
          if ((createError as { code?: string }).code === '23505') {
            return NextResponse.json(
              {
                success: false,
                error: `A ${registration.user_type} record with this email or account already exists. No changes were applied.`,
                code: 'ACCOUNT_EMAIL_CONFLICT',
                accountConflict: true,
              },
              { status: 409, headers: NO_STORE_HEADERS }
            );
          }
          console.error(`${targetTable} creation error:`, createError.code || createError.message);
          return NextResponse.json(
            { error: `Failed to create ${registration.user_type} record. Approval was not applied.` },
            { status: 500, headers: NO_STORE_HEADERS }
          );
        }
      }
    }

    const { data: updatedRegistration, error: updateError } = await supabaseAdmin
      .from('registrations')
      .update({
        status: newStatus,
        reviewed_by: adminUserId,
        reviewed_at: now,
        admin_notes: notesText || null,
      })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      console.error('Registration update error:', updateError.code || updateError.message);
      return NextResponse.json(
        { error: 'Failed to update registration status.' },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: `Registration ${newStatus} successfully.`,
        registration: updatedRegistration,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Registration approval error:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
