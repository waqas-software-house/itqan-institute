import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { isValidUuid, requireAdmin } from "@/lib/admission/auth-server";
import { enrichApplications, type ApplicationRow } from "@/lib/admission/admin-records";

export const dynamic = "force-dynamic";

const reviewActionSchema = z.object({
  status: z.enum(["pending", "under_review", "approved", "rejected", "deferred"]),
  adminNotes: z.string().max(2000).optional().default(""),
});

function extractSafeErrorCode(err: unknown): string {
  if (!err || typeof err !== "object") return "UNKNOWN";
  const record = err as { code?: unknown; name?: unknown };
  if (typeof record.code === "string" && record.code.trim()) {
    return record.code.trim().slice(0, 64);
  }
  if (typeof record.name === "string" && record.name.trim()) {
    return record.name.trim().slice(0, 64);
  }
  return "UNKNOWN";
}

function logReviewError(stage: string, code: string) {
  console.error(
    JSON.stringify({
      scope: "admin.applications.review",
      stage,
      code,
    })
  );
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid application ID." }, { status: 400 });
  }

  try {
    const { data: application, error } = await supabaseAdmin
      .from("applications")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error || !application) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }

    const [enriched] = await enrichApplications([application as ApplicationRow], {
      includeEducation: true,
    });

    return NextResponse.json(
      {
        success: true,
        application: enriched,
      },
      { headers: { "Cache-Control": "no-store, private" } }
    );
  } catch (err) {
    logReviewError("get_unexpected", extractSafeErrorCode(err));
    return NextResponse.json(
      { error: "Failed to load application details." },
      { status: 500, headers: { "Cache-Control": "no-store, private" } }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid application ID." }, { status: 400 });
  }

  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const parsed = reviewActionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid review action." },
        { status: 400 }
      );
    }

    const { status, adminNotes } = parsed.data;

    // Execute status change, profile activation, exact-UUID legacy sync, and
    // non-auto-merging student/teacher/enrollment creation inside ONE DB transaction.
    const { data: rpcResult, error: rpcError } = await supabaseAdmin.rpc(
      "process_admission_decision",
      {
        p_application_id: id,
        p_status: status,
        p_admin_notes: adminNotes.trim(),
        p_reviewer_auth_id: auth.admin.id,
      }
    );

    if (rpcError) {
      const code = extractSafeErrorCode(rpcError);
      logReviewError("process_admission_decision", code);

      if (code === "PGRST202" || code === "42883" || code === "42P01") {
        return NextResponse.json(
          {
            error: "The admission approval workflow migration is not applied yet.",
            code: "DATABASE_SCHEMA_OUTDATED",
          },
          { status: 500 }
        );
      }

      if (code === "22P02") {
        return NextResponse.json(
          { error: "Invalid review action." },
          { status: 400 }
        );
      }

      return NextResponse.json(
        {
          error: "Application review failed and all changes were rolled back. Please retry.",
          code: "APPROVAL_TRANSACTION_FAILED",
        },
        { status: 500 }
      );
    }

    const result = rpcResult as {
      found?: boolean;
      conflict?: boolean;
      conflictCode?: string;
      application?: Record<string, unknown>;
      accountConflict?: boolean;
      warnings?: unknown;
    } | null;

    if (!result || !result.found || !result.application) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }

    const warnings = Array.isArray(result.warnings)
      ? result.warnings.filter((w): w is string => typeof w === "string")
      : [];

    if (result.conflict || result.accountConflict) {
      logReviewError(
        "account_email_conflict",
        typeof result.conflictCode === "string"
          ? result.conflictCode
          : "EMAIL_CONFLICT_NO_AUTOMERGE"
      );
      return NextResponse.json(
        {
          success: false,
          error:
            warnings[0] ||
            "Approval blocked due to an existing account with this email. No changes were applied.",
          code:
            typeof result.conflictCode === "string"
              ? result.conflictCode
              : "ACCOUNT_EMAIL_CONFLICT",
          accountConflict: true,
          warnings,
          application: result.application,
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      application: result.application,
      ...(warnings.length > 0 ? { warnings } : {}),
    });
  } catch (err) {
    logReviewError("patch_unexpected", extractSafeErrorCode(err));
    return NextResponse.json(
      { error: "Failed to update application." },
      { status: 500 }
    );
  }
}
