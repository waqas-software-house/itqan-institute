"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { ChevronRight, Sparkles, RefreshCw, BookOpen } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { useLiveCourses } from "./useLiveCourses";
import { CourseRing3D } from "./CourseRing3D";

export function FeaturedCoursesSection() {
  const { t, isRTL } = useTranslation();
  const { courses, loading, error, refetch } = useLiveCourses();

  return (
    <section className="relative py-24 overflow-hidden bg-[var(--background)]">
      <div className="absolute inset-0 islamic-mesh-light opacity-90 pointer-events-none" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/4 w-[480px] h-[480px] rounded-full blur-3xl opacity-35"
        style={{
          background:
            "radial-gradient(circle, rgba(201,168,76,0.18) 0%, transparent 70%)",
        }}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center gap-2.5 text-[#9C7A27] text-xs font-bold uppercase tracking-[0.2em] mb-4">
            <span className="h-px w-8 bg-[#C9A84C]" />
            <Sparkles className="w-3.5 h-3.5 text-[#C9A84C]" />
            <span>{t("courses.ourPrograms") || "Our Programs"}</span>
            <Sparkles className="w-3.5 h-3.5 text-[#C9A84C]" />
            <span className="h-px w-8 bg-[#C9A84C]" />
          </div>

          <h2
            className={`font-display text-[var(--text-primary)] text-4xl md:text-5xl lg:text-6xl font-bold mb-4 leading-tight ${
              isRTL ? "arabic-text" : ""
            }`}
          >
            {t("courses.subtitle") || "Complete 24-Course Islamic Curriculum"}
          </h2>

          <p
            className={`text-[var(--text-secondary)] text-base md:text-lg max-w-2xl mx-auto leading-relaxed ${
              isRTL ? "arabic-text" : ""
            }`}
          >
            {t("courses.description") ||
              "Structured learning paths from foundational to advanced specialization levels across 5 disciplines"}
          </p>

          <div className="gold-rule max-w-xs mx-auto mt-6" />
        </motion.div>

        {/* Live Supabase Courses States */}
        <div className="mb-14">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-[420px] rounded-2xl border border-[var(--border)] bg-[var(--background-card)] overflow-hidden animate-pulse"
                >
                  <div className="h-44 bg-[#0D4D2F]/15" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-20 bg-[#C9A84C]/25 rounded" />
                    <div className="h-5 w-3/4 bg-[#0D4D2F]/15 rounded" />
                    <div className="h-3.5 w-full bg-[#0D4D2F]/10 rounded" />
                    <div className="h-3.5 w-2/3 bg-[#0D4D2F]/10 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="max-w-lg mx-auto text-center glass-panel rounded-2xl p-8">
              <p className="text-[var(--text-primary)] font-semibold mb-2">
                Could not load courses
              </p>
              <p className="text-sm text-[var(--text-muted)] mb-5">{error}</p>
              <button
                type="button"
                onClick={refetch}
                className="btn-secondary mx-auto"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Try Again</span>
              </button>
            </div>
          ) : courses.length === 0 ? (
            <div className="max-w-lg mx-auto text-center glass-panel rounded-2xl p-8">
              <BookOpen className="w-8 h-8 text-[#9C7A27] mx-auto mb-3" />
              <p className="text-[var(--text-primary)] font-semibold">
                No published courses available yet.
              </p>
            </div>
          ) : (
            <CourseRing3D
              courses={courses}
              defaultView="carousel"
              isRTL={isRTL}
              maxRingItems={10}
            />
          )}
        </div>

        {/* View All CTA */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center"
        >
          <Link
            href="/courses"
            className={`group cinematic-sheen inline-flex items-center gap-3 bg-gradient-to-r from-[#0D4D2F] via-[#146941] to-[#1A7A4A] text-white px-9 py-4 rounded-xl font-semibold text-base border border-[#C9A84C]/55 shadow-[0_14px_34px_-10px_rgba(13,77,47,0.5)] hover:-translate-y-0.5 transition-all duration-200 ${
              isRTL ? "flex-row-reverse" : ""
            }`}
          >
            <span>{t("courses.viewAll") || "Explore All Courses"}</span>
            <ChevronRight
              className={`w-5 h-5 text-[#F3E3AD] transition-transform ${
                isRTL
                  ? "rotate-180 group-hover:-translate-x-1"
                  : "group-hover:translate-x-1"
              }`}
            />
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
