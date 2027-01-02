"use client";

import { useEffect, useState } from "react";
import type { PublicNotice, PublicTeacher } from "@/app/api/public/homepage/route";

export interface HomepageData {
  source: "supabase" | "local";
  coursesCount: number | null;
  studentsCount: number | null;
  teachersCount: number | null;
  teachers: PublicTeacher[];
  notices: PublicNotice[];
  loading: boolean;
}

export function useHomepageData(): HomepageData {
  const [state, setState] = useState<HomepageData>({
    source: "local",
    coursesCount: null,
    studentsCount: null,
    teachersCount: null,
    teachers: [],
    notices: [],
    loading: true,
  });

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/public/homepage/", {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!json || controller.signal.aborted) return;
        setState({
          source: json.source === "supabase" ? "supabase" : "local",
          coursesCount:
            typeof json.coursesCount === "number" ? json.coursesCount : null,
          studentsCount:
            typeof json.studentsCount === "number" ? json.studentsCount : null,
          teachersCount:
            typeof json.teachersCount === "number" ? json.teachersCount : null,
          teachers: Array.isArray(json.teachers) ? json.teachers : [],
          notices: Array.isArray(json.notices) ? json.notices : [],
          loading: false,
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState((prev) => ({ ...prev, loading: false }));
        }
      });

    return () => controller.abort();
  }, []);

  return state;
}
