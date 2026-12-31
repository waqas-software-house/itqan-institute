export const PRODUCTION_SITE_URL = "https://itqaninstitute.com";

const LOOPBACK_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "[::1]",
]);

function isLoopbackHostname(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase();
  return LOOPBACK_HOSTS.has(lower) || lower.endsWith(".localhost");
}

function normalizeCandidateOrigin(
  raw: string | undefined | null,
  disallowLoopback: boolean
): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    if (disallowLoopback && isLoopbackHostname(parsed.hostname)) {
      return null;
    }
    if (disallowLoopback && parsed.protocol !== "https:") {
      parsed.protocol = "https:";
    }
    return parsed.origin.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/**
 * Resolves the canonical public site origin for auth emails and callbacks.
 * In production, never returns localhost, 127.0.0.1, or proxy-internal request origins.
 */
export function getCanonicalSiteUrl(requestOrigin?: string | null): string {
  const isProduction = process.env.NODE_ENV === "production";

  const envCandidates = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.SITE_URL,
  ];

  for (const candidate of envCandidates) {
    const normalized = normalizeCandidateOrigin(candidate, isProduction);
    if (normalized) {
      return normalized;
    }
  }

  if (!isProduction && requestOrigin) {
    const normalizedRequest = normalizeCandidateOrigin(requestOrigin, false);
    if (normalizedRequest) {
      return normalizedRequest;
    }
  }

  return PRODUCTION_SITE_URL;
}

/**
 * Exact Supabase Auth redirect URL for password recovery emails.
 * Trailing slash matches `trailingSlash: true` in `next.config.mjs`.
 */
export function getPasswordResetRedirectUrl(requestOrigin?: string | null): string {
  return `${getCanonicalSiteUrl(requestOrigin)}/auth/reset-password/`;
}

/**
 * Validates that a callback `next` parameter is strictly a safe same-origin relative path.
 */
export function sanitizeNextPath(
  rawPath: string | null | undefined,
  fallback: string = "/auth/reset-password/"
): string {
  if (!rawPath || typeof rawPath !== "string") return fallback;
  const trimmed = rawPath.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(trimmed)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, PRODUCTION_SITE_URL);
    if (parsed.origin !== PRODUCTION_SITE_URL) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return fallback;
  }
}
