export const dynamicParams = true;

import { getCourseBySlug, courses as staticCourses } from "@/lib/courses-data";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { normalizeCourseRow, type SupabaseCourseRow } from "@/features/courses";
import type { Course } from "@/types";
import CourseDetailView from "./CourseDetailView";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface CourseDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return staticCourses.map((course) => ({
    slug: course.slug,
  }));
}

async function loadCourseAndRelated(
  slug: string
): Promise<{ course: Course | null; relatedCourses: Course[] }> {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const { data: row, error } = await supabaseAdmin
        .from("courses")
        .select("*")
        .eq("slug", slug)
        .eq("status", "published")
        .maybeSingle();

      if (!error && row) {
        const liveCourse = normalizeCourseRow(row as SupabaseCourseRow);
        const { data: relatedRows } = await supabaseAdmin
          .from("courses")
          .select("*")
          .eq("category", liveCourse.category)
          .eq("status", "published")
          .neq("id", liveCourse.id)
          .order("display_order", { ascending: true })
          .limit(3);

        return {
          course: liveCourse,
          relatedCourses: (relatedRows || []).map((r, i) =>
            normalizeCourseRow(r as SupabaseCourseRow, i)
          ),
        };
      }
    } catch (err) {
      console.error("Supabase course detail fallback:", err);
    }
  }

  const fallback = getCourseBySlug(slug) ?? null;
  if (!fallback) return { course: null, relatedCourses: [] };

  const relatedCourses = staticCourses
    .filter((c) => c.category === fallback.category && c.id !== fallback.id)
    .slice(0, 3);
  return { course: fallback, relatedCourses };
}

export default async function CourseDetailPage({
  params,
}: CourseDetailPageProps) {
  const { slug } = await params;
  const { course, relatedCourses } = await loadCourseAndRelated(slug);

  if (!course) {
    return (
      <main className="min-h-screen bg-[var(--background)]">
        <Navbar />
        <div className="pt-32 pb-20 text-center">
          <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-4">
            Course Not Found
          </h1>
          <Link
            href="/courses"
            className="inline-flex items-center gap-2 text-[var(--primary)] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Courses
          </Link>
        </div>
        <Footer />
      </main>
    );
  }

  return <CourseDetailView course={course} relatedCourses={relatedCourses} />;
}
