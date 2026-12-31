import { z } from "zod";
import { UPLOAD_LIMITS } from "./constants";

export function cleanText(value: string | undefined | null): string {
  if (!value) return "";
  return value.trim().replace(/[<>]/g, "");
}

export interface PasswordRuleResult {
  key: "length" | "uppercase" | "lowercase" | "number";
  passed: boolean;
}

export function evaluatePasswordRules(password: string): PasswordRuleResult[] {
  return [
    { key: "length", passed: password.length >= 8 },
    { key: "uppercase", passed: /[A-Z]/.test(password) },
    { key: "lowercase", passed: /[a-z]/.test(password) },
    { key: "number", passed: /[0-9]/.test(password) },
  ];
}

export function isPasswordStrong(password: string): boolean {
  return evaluatePasswordRules(password).every((rule) => rule.passed);
}

const phoneDigitsRegex = /^\+?[0-9\s\-()]{7,20}$/;

const optionalText = (maxLen: number) =>
  z
    .string()
    .max(maxLen)
    .optional()
    .transform((v) => (v ? cleanText(v) : ""));

export const educationEntrySchema = z.object({
  educationType: z.enum(["general", "islamic"]).default("general"),
  institutionName: z.string().trim().min(1).max(200),
  degreeTitle: optionalText(200),
  completionYear: z
    .union([z.number().int().min(1900).max(2100), z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === null || val === undefined || val === "") return null;
      const num = typeof val === "number" ? val : parseInt(val, 10);
      return Number.isFinite(num) && num >= 1900 && num <= 2100 ? num : null;
    }),
  details: optionalText(500),
});

const safeStoragePathSchema = z
  .string()
  .max(400)
  .refine(
    (p) => p === "" || (/^[a-zA-Z0-9_\-/]+\.(jpg|jpeg|png|pdf)$/i.test(p) && !p.includes("..")),
    "Invalid file path"
  );

const DRAFT_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;
const UUID_FILENAME_PHOTO_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png)$/i;
const UUID_FILENAME_DOC_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png)$/i;

/**
 * Validates and normalizes an admission draft ID / idempotency key.
 * Returns null if missing or malformed so callers never fall back to a shared folder.
 */
export function normalizeDraftId(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return DRAFT_ID_REGEX.test(trimmed) ? trimmed : null;
}

/**
 * Confirms an uploaded storage object path strictly belongs to the given draft ID
 * and matches the expected UUID filename + extension for its upload category.
 */
export function isFileOwnedByDraft(
  objectPath: string,
  draftId: string,
  kind: "photo" | "document"
): boolean {
  if (!objectPath || !DRAFT_ID_REGEX.test(draftId)) return false;
  if (objectPath.includes("..") || objectPath.includes("\\") || objectPath.startsWith("/")) {
    return false;
  }
  const expectedPrefix = `pending/${draftId}/`;
  if (!objectPath.startsWith(expectedPrefix)) return false;
  const filename = objectPath.slice(expectedPrefix.length);
  if (!filename || filename.includes("/")) return false;
  return kind === "photo"
    ? UUID_FILENAME_PHOTO_REGEX.test(filename)
    : UUID_FILENAME_DOC_REGEX.test(filename);
}

export const admissionSubmitSchema = z
  .object({
    applicantType: z.enum(["student", "teacher"]),
    idempotencyKey: z.string().min(8).max(120),
    captchaToken: z.string().optional().default(""),

    // Personal (address, city, photo are optional)
    fullName: z.string().trim().min(2, "Full name is required").max(150).transform(cleanText),
    email: z.string().trim().toLowerCase().email("Enter a valid email address").max(200),
    countryCode: z.string().trim().min(1, "Select a country code").max(8),
    phone: z
      .string()
      .trim()
      .regex(phoneDigitsRegex, "Enter a valid phone number")
      .max(25),
    country: z.string().trim().min(2, "Select your country").max(100).transform(cleanText),
    city: optionalText(100),
    fullAddress: optionalText(500),
    age: z
      .union([z.number(), z.string(), z.null(), z.undefined()])
      .transform((val) => {
        if (val === null || val === undefined || val === "") return null;
        const n = typeof val === "number" ? val : parseInt(val, 10);
        return Number.isFinite(n) ? n : NaN;
      })
      .refine((n) => n === null || (n >= 3 && n <= 120), "Enter an age between 3 and 120"),
    preferredLanguage: z.enum(["en", "ar", "ur"]).default("en"),

    // Guardian (required when student age < 18)
    guardianName: optionalText(150),
    guardianPhone: optionalText(30),
    guardianRelation: optionalText(60),

    // Education (optional)
    education: z.array(educationEntrySchema).max(10).optional().default([]),

    // Student course selection
    courseId: optionalText(100),
    preferredTiming: z
      .enum(["morning", "afternoon", "evening", "flexible", ""])
      .optional()
      .default(""),

    // Teacher fields
    qualification: optionalText(150),
    experienceYears: optionalText(50),
    specialization: optionalText(150),
    languagesKnown: z.array(z.string().max(40)).max(10).optional().default([]),

    // Private uploaded file paths (optional for students; CV recommended/required for teachers)
    photoPath: safeStoragePathSchema.optional().default(""),
    cvPath: safeStoragePathSchema.optional().default(""),
    certificatePaths: z.array(safeStoragePathSchema).max(5).optional().default([]),

    // Account password (sent to Supabase Auth ONLY — never stored in app tables)
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128)
      .refine(isPasswordStrong, "Password must include uppercase, lowercase, and a number"),
    confirmPassword: z.string().min(1, "Please confirm your password"),

    // Optional note
    message: optionalText(2000),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmPassword"],
        message: "Passwords do not match",
      });
    }

    if (data.applicantType === "student") {
      if (data.age === null || Number.isNaN(data.age)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["age"],
          message: "Age is required for student applications",
        });
      } else if (data.age < 18) {
        if (!data.guardianName || data.guardianName.length < 2) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["guardianName"],
            message: "Guardian name is required for applicants under 18",
          });
        }
        if (!data.guardianPhone || !phoneDigitsRegex.test(data.guardianPhone)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["guardianPhone"],
            message: "Valid guardian phone number is required for applicants under 18",
          });
        }
      }

      if (!data.courseId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["courseId"],
          message: "Please select a course",
        });
      }

      if (!data.preferredTiming) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["preferredTiming"],
          message: "Please select your preferred class timing",
        });
      }
    }

    if (data.applicantType === "teacher") {
      if (!data.qualification) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["qualification"],
          message: "Qualification is required for teacher applications",
        });
      }
      if (!data.specialization) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["specialization"],
          message: "Specialization is required for teacher applications",
        });
      }
      if (!data.experienceYears) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["experienceYears"],
          message: "Teaching experience is required",
        });
      }
      if (!data.languagesKnown || data.languagesKnown.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["languagesKnown"],
          message: "Select at least one teaching language",
        });
      }
    }
  });

export type AdmissionSubmitInput = z.infer<typeof admissionSubmitSchema>;

/**
 * Inspect magic bytes to ensure uploaded file content matches its declared type.
 */
export function verifyFileSignature(
  buffer: Uint8Array,
  kind: "photo" | "document"
): { valid: boolean; detectedMime?: string; ext?: string } {
  if (buffer.length < 4) return { valid: false };

  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isPdf =
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46;

  if (kind === "photo") {
    if (isJpeg) return { valid: true, detectedMime: "image/jpeg", ext: "jpg" };
    if (isPng) return { valid: true, detectedMime: "image/png", ext: "png" };
    return { valid: false };
  }

  if (isPdf) return { valid: true, detectedMime: "application/pdf", ext: "pdf" };
  if (isJpeg) return { valid: true, detectedMime: "image/jpeg", ext: "jpg" };
  if (isPng) return { valid: true, detectedMime: "image/png", ext: "png" };
  return { valid: false };
}

export function validateClientFile(
  file: File,
  kind: "photo" | "document"
): string | null {
  const limits = UPLOAD_LIMITS[kind];
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (!(limits.allowedExtensions as readonly string[]).includes(ext)) {
    return kind === "photo"
      ? "Only JPG or PNG photos are allowed."
      : "Only PDF, JPG, or PNG files are allowed.";
  }
  if (!(limits.allowedMimeTypes as readonly string[]).includes(file.type)) {
    return kind === "photo"
      ? "Only JPG or PNG photos are allowed."
      : "Only PDF, JPG, or PNG files are allowed.";
  }
  if (file.size > limits.maxBytes) {
    return kind === "photo"
      ? "Photo must be 2 MB or smaller."
      : "Document must be 5 MB or smaller.";
  }
  return null;
}

export async function verifyTurnstileToken(
  token: string,
  remoteIp?: string
): Promise<{ success: boolean; error?: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    // Allow gracefully when CAPTCHA secret is not configured in local preview
    return { success: true };
  }

  if (!token) {
    return { success: false, error: "Please complete the verification check." };
  }

  try {
    const body = new URLSearchParams({
      secret,
      response: token,
      ...(remoteIp && remoteIp !== "unknown" ? { remoteip: remoteIp } : {}),
    });

    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      }
    );

    if (!res.ok) {
      return { success: false, error: "Verification service unavailable. Please retry." };
    }

    const result = (await res.json()) as { success?: boolean };
    if (!result.success) {
      return { success: false, error: "Verification failed. Please try again." };
    }

    return { success: true };
  } catch {
    return { success: false, error: "Unable to verify request. Please try again." };
  }
}

export function sanitizeSearchTerm(raw: string | null): string {
  if (!raw) return "";
  // Strip PostgREST filter delimiters so search input cannot alter filter logic
  return raw
    .trim()
    .replace(/[%(),.*\\]/g, "")
    .slice(0, 80);
}
