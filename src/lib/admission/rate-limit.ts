import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

// Bounded in-memory fallback for single-node dev/preview environments
const memoryStore = new Map<string, number[]>();

export function getClientIp(request: Request | NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim().slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim().slice(0, 64);
  return "unknown";
}

function checkMemoryRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const cutoff = now - windowMs;
  const timestamps = (memoryStore.get(key) || []).filter((t) => t > cutoff);

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] || now;
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }

  timestamps.push(now);
  memoryStore.set(key, timestamps);

  // Prevent unbounded growth
  if (memoryStore.size > 5000) {
    const firstKey = memoryStore.keys().next().value;
    if (firstKey) memoryStore.delete(firstKey);
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - timestamps.length),
    retryAfterSeconds: 0,
  };
}

export async function checkRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  // 1. Prefer Upstash Redis when configured (distributed, serverless-safe)
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (redisUrl && redisToken) {
    try {
      const key = `rl:${bucketKey}`;
      const res = await fetch(`${redisUrl}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${redisToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", key],
          ["EXPIRE", key, windowSeconds, "NX"],
          ["TTL", key],
        ]),
      });

      if (res.ok) {
        const data = (await res.json()) as Array<{ result?: number }>;
        const count = Number(data?.[0]?.result ?? 1);
        const ttl = Number(data?.[2]?.result ?? windowSeconds);
        return {
          allowed: count <= maxRequests,
          remaining: Math.max(0, maxRequests - count),
          retryAfterSeconds: count > maxRequests ? Math.max(1, ttl) : 0,
        };
      }
    } catch {
      // Fall through cleanly to database or memory limiter
    }
  }

  // 2. Try Supabase rate-limit table when Supabase is configured
  const hasSupabase =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (hasSupabase) {
    try {
      const sinceIso = new Date(Date.now() - windowSeconds * 1000).toISOString();
      const { count, error } = await supabaseAdmin
        .from("admission_rate_limits")
        .select("id", { count: "exact", head: true })
        .eq("bucket_key", bucketKey)
        .gte("created_at", sinceIso);

      if (!error && typeof count === "number") {
        if (count >= maxRequests) {
          return {
            allowed: false,
            remaining: 0,
            retryAfterSeconds: windowSeconds,
          };
        }
        await supabaseAdmin
          .from("admission_rate_limits")
          .insert({ bucket_key: bucketKey });
        return {
          allowed: true,
          remaining: Math.max(0, maxRequests - count - 1),
          retryAfterSeconds: 0,
        };
      }
    } catch {
      // Table may not exist yet before migration — fall back to memory
    }
  }

  // 3. Single-instance memory fallback
  return checkMemoryRateLimit(bucketKey, maxRequests, windowSeconds * 1000);
}
