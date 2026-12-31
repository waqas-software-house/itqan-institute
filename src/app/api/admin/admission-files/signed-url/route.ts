import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { requireAdmin } from "@/lib/admission/auth-server";

export const dynamic = "force-dynamic";

const SIGNED_URL_TTL_SECONDS = 120; // 2 minutes

/**
 * Admin-only signed URL endpoint for the now-private legacy `admission-files` bucket.
 * Preserves authorized access to historical uploads while blocking all public access.
 */
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const requestedPath = (searchParams.get("path") || "").trim();

  if (
    !requestedPath ||
    requestedPath.length > 400 ||
    requestedPath.includes("..") ||
    requestedPath.includes("\\") ||
    requestedPath.startsWith("/") ||
    !/^[a-zA-Z0-9_\-./]+$/.test(requestedPath)
  ) {
    return NextResponse.json({ error: "Invalid file path." }, { status: 400 });
  }

  try {
    const { data: signed, error: signedError } = await supabaseAdmin.storage
      .from("admission-files")
      .createSignedUrl(requestedPath, SIGNED_URL_TTL_SECONDS);

    if (signedError || !signed?.signedUrl) {
      const code =
        signedError &&
        typeof (signedError as { code?: unknown }).code === "string"
          ? String((signedError as { code?: unknown }).code).slice(0, 64)
          : "SIGNED_URL_ERROR";
      console.error(
        JSON.stringify({
          scope: "admin.admission_files.signed_url",
          stage: "create_signed_url",
          code,
        })
      );
      return NextResponse.json(
        { error: "File not found or temporary link could not be generated." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        url: signed.signedUrl,
        expiresInSeconds: SIGNED_URL_TTL_SECONDS,
      },
      { headers: { "Cache-Control": "no-store, private" } }
    );
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err && typeof err.code === "string"
        ? err.code.slice(0, 64)
        : "UNKNOWN";
    console.error(
      JSON.stringify({
        scope: "admin.admission_files.signed_url",
        stage: "unexpected",
        code,
      })
    );
    return NextResponse.json(
      { error: "Failed to create signed file URL." },
      { status: 500 }
    );
  }
}
