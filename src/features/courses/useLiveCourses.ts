"use client";

import { useCallback, useEffect, useState } from "react";
import {
  normalizeCourseRow,
  type LiveCourse,
  type SupabaseCourseRow,
} from "./normalizeCourse";

interface UseLiveCoursesResult {
  courses: LiveCourse[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useLiveCourses(options?: {
  category?: string;
  level?: string;
}): UseLiveCoursesResult {
  const category = options?.category;
  const level = options?.level;
  const [courses, setCourses] = useState<LiveCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const refetch = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (category && category !== "All") params.set("category", category);
        if (level && level !== "All") params.set("level", level);
        const query = params.toString();
        const url = query ? `/api/courses/?${query}` : "/api/courses/";

        const res = await fetch(url, {
          signal: controller.signal,
          cache: "no-store",
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Unable to load courses right now.");
        }

        const data = (await res.json()) as { courses?: SupabaseCourseRow[] };
        const normalized = (data.courses || []).map((row, idx) =>
          normalizeCourseRow(row, idx)
        );
        setCourses(normalized);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load courses right now."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    load();
    return () => controller.abort();
  }, [category, level, reloadTick]);

  return { courses, loading, error, refetch };
}
