import { NextResponse } from "next/server";
import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { UPLOAD_LIMITS } from "@/lib/admission/constants";
import { normalizeDraftId, verifyFileSignature } from "@/lib/admission/validation";
import { checkRateLimit, getClientIp } from "@/lib/admission/rate-limit";
import { isSupabaseConfigured } from "@/lib/admission/auth-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit(`upload:${ip}`, 20, 10 * 60);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many uploads. Please wait a few minutes and try again." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: "File storage is not configured on this environment yet." },
        { status: 503 }
      );
    }

    const contentType = request.headers.get("content-type") || "";
    if (!contentType.toLowerCase().includes("multipart/form-data")) {
      return NextResponse.json(
        { error: "Please upload a file using multipart/form-data." },
        { status: 400 }
      );
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { error: "Invalid upload request payload." },
        { status: 400 }
      );
    }
    const file = formData.get("file");
    const kindRaw = String(formData.get("kind") || "").toLowerCase();
    const draftIdRaw = String(formData.get("draftId") || "");
    const safeDraftId = normalizeDraftId(draftIdRaw);

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please choose a file to upload." }, { status: 400 });
    }

    if (kindRaw !== "photo" && kindRaw !== "document") {
      return NextResponse.json({ error: "Invalid file category." }, { status: 400 });
    }

    if (!safeDraftId) {
      return NextResponse.json(
        { error: "Invalid application draft reference. Please refresh and try again." },
        { status: 400 }
      );
    }

    const kind = kindRaw;
    const limits = UPLOAD_LIMITS[kind];

    if (file.size <= 0) {
      return NextResponse.json({ error: "The selected file is empty." }, { status: 400 });
    }

    if (file.size > limits.maxBytes) {
      return NextResponse.json(
        {
          error:
            kind === "photo"
              ? "Photo must be 2 MB or smaller."
              : "File must be 5 MB or smaller.",
        },
        { status: 400 }
      );
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (!(limits.allowedExtensions as readonly string[]).includes(ext)) {
      return NextResponse.json(
        {
          error:
            kind === "photo"
              ? "Only JPG and PNG photos are allowed."
              : "Only PDF, JPG, and PNG files are allowed.",
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);

    const signature = verifyFileSignature(bytes, kind);
    if (!signature.valid || !signature.detectedMime || !signature.ext) {
      return NextResponse.json(
        {
          error:
            kind === "photo"
              ? "Invalid image file. Please upload a real JPG or PNG photo."
              : "Invalid document. Please upload a real PDF, JPG, or PNG file.",
        },
        { status: 400 }
      );
    }

    const objectName = `${crypto.randomUUID()}.${signature.ext}`;
    const objectPath = `pending/${safeDraftId}/${objectName}`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from(limits.bucket)
      .upload(objectPath, bytes, {
        contentType: signature.detectedMime,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      const code =
        typeof (uploadError as { code?: unknown }).code === "string"
          ? String((uploadError as { code?: unknown }).code).slice(0, 64)
          : "STORAGE_ERROR";
      console.error(JSON.stringify({ scope: "admissions.upload", stage: "storage_put", code }));
      return NextResponse.json(
        { error: "Could not upload file. Please retry." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      bucket: limits.bucket,
      path: objectPath,
      fileName: file.name.slice(0, 120),
      mimeType: signature.detectedMime,
      size: file.size,
      kind,
    });
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err && typeof err.code === "string"
        ? err.code.slice(0, 64)
        : "UNKNOWN";
    console.error(JSON.stringify({ scope: "admissions.upload", stage: "unexpected", code }));
    return NextResponse.json(
      { error: "Upload failed due to a server error. Please retry." },
      { status: 500 }
    );
  }
}
