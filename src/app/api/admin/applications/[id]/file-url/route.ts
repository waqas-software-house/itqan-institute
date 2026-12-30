import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { isValidUuid, requireAdmin } from "@/lib/admission/auth-server";

export const dynamic = "force-dynamic";

const SIGNED_URL_TTL_SECONDS = 120; // 2 minutes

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

  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind");
  const requestedPath = searchParams.get("path") || "";

  if (!requestedPath || requestedPath.includes("..")) {
    return NextResponse.json({ error: "Invalid file path." }, { status: 400 });
  }

  if (kind !== "photo" && kind !== "cv" && kind !== "certificate") {
    return NextResponse.json({ error: "Invalid file kind." }, { status: 400 });
  }

  try {
    // Confirm the requested path actually belongs to this application
    const { data: application, error } = await supabaseAdmin
      .from("applications")
      .select("photo_path, cv_path, certificate_paths")
      .eq("id", id)
      .maybeSingle();

    if (error || !application) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }

    const allowedPaths =
      kind === "photo"
        ? [application.photo_path]
        : kind === "cv"
          ? [application.cv_path]
          : Array.isArray(application.certificate_paths)
            ? application.certificate_paths
            : [];

    if (!allowedPaths.includes(requestedPath)) {
      return NextResponse.json(
        { error: "File does not belong to this application." },
        { status: 403 }
      );
    }

    const bucket = kind === "photo" ? "admission-photos" : "admission-documents";
    const { data: signed, error: signedError } = await supabaseAdmin.storage
      .from(bucket)
      .createSignedUrl(requestedPath, SIGNED_URL_TTL_SECONDS);

    if (signedError || !signed?.signedUrl) {
      return NextResponse.json(
        { error: "Could not generate temporary file link." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      url: signed.signedUrl,
      expiresInSeconds: SIGNED_URL_TTL_SECONDS,
    });
  } catch (err) {
    console.error("[admin/applications/[id]/file-url]", err);
    return NextResponse.json(
      { error: "Failed to create signed file URL." },
      { status: 500 }
    );
  }
}
