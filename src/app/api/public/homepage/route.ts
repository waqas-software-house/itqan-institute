import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { courses as staticCourses } from "@/lib/courses-data";

export const dynamic = "force-dynamic";

export interface PublicTeacher {
  id: string;
  full_name: string;
  specialization: string | null;
  credentials: string | null;
  bio: string | null;
  photo_url: string | null;
}

export interface PublicNotice {
  id: string;
  title: string;
  body: string;
  date?: string | null;
  ctaLabel?: string | null;
  ctaHref?: string | null;
}

export async function GET() {
  const hasSupabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  if (!hasSupabase) {
    return NextResponse.json({
      source: "local",
      coursesCount: staticCourses.filter((c) => c.status === "published").length,
      studentsCount: null,
      teachersCount: null,
      teachers: [] as PublicTeacher[],
      notices: [] as PublicNotice[],
    });
  }

  try {
    const [coursesRes, studentsRes, teachersRes, announcementsRes] =
      await Promise.allSettled([
        supabaseAdmin
          .from("courses")
          .select("id", { count: "exact", head: true })
          .eq("status", "published"),
        supabaseAdmin
          .from("students")
          .select("id", { count: "exact", head: true })
          .eq("status", "active"),
        supabaseAdmin
          .from("teachers")
          .select("id, full_name, specialization, credentials, bio, photo_url", {
            count: "exact",
          })
          .eq("status", "active")
          .limit(12),
        supabaseAdmin
          .from("announcements")
          .select("id, title, message, content, created_at, expires_at")
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

    const coursesCount =
      coursesRes.status === "fulfilled" && !coursesRes.value.error
        ? coursesRes.value.count ?? staticCourses.length
        : staticCourses.length;

    const studentsCount =
      studentsRes.status === "fulfilled" && !studentsRes.value.error
        ? studentsRes.value.count
        : null;

    let teachers: PublicTeacher[] = [];
    let teachersCount: number | null = null;
    if (teachersRes.status === "fulfilled" && !teachersRes.value.error) {
      teachersCount = teachersRes.value.count ?? null;
      teachers = (teachersRes.value.data || []).map((row) => ({
        id: String(row.id),
        full_name: String(row.full_name || "").trim(),
        specialization: row.specialization ? String(row.specialization) : null,
        credentials: row.credentials ? String(row.credentials) : null,
        bio: row.bio ? String(row.bio) : null,
        photo_url: row.photo_url ? String(row.photo_url) : null,
      })).filter((t) => Boolean(t.full_name));
    }

    let notices: PublicNotice[] = [];
    if (
      announcementsRes.status === "fulfilled" &&
      !announcementsRes.value.error &&
      Array.isArray(announcementsRes.value.data)
    ) {
      const now = Date.now();
      notices = announcementsRes.value.data
        .filter((row) => {
          if (!row.expires_at) return true;
          const exp = new Date(String(row.expires_at)).getTime();
          return Number.isNaN(exp) || exp >= now;
        })
        .map((row) => ({
          id: String(row.id),
          title: String(row.title || "").trim(),
          body: String(row.message || row.content || "").trim(),
          date: row.created_at ? String(row.created_at) : null,
        }))
        .filter((n) => Boolean(n.title && n.body));
    }

    return NextResponse.json({
      source: "supabase",
      coursesCount,
      studentsCount: studentsCount && studentsCount > 0 ? studentsCount : null,
      teachersCount: teachersCount && teachersCount > 0 ? teachersCount : null,
      teachers,
      notices,
    });
  } catch {
    return NextResponse.json({
      source: "local",
      coursesCount: staticCourses.filter((c) => c.status === "published").length,
      studentsCount: null,
      teachersCount: null,
      teachers: [] as PublicTeacher[],
      notices: [] as PublicNotice[],
    });
  }
}
