"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { Clock, BookOpen, CheckCircle, ChevronRight, GraduationCap, DollarSign, Play } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { Course } from "@/types";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { TiltCard3D } from "@/components/cinematic";

const levelColors: Record<string, string> = {
  beginner: "bg-gradient-to-r from-[#1F8A56] to-[#0D5B36] text-[#F5F1E6]",
  intermediate: "bg-gradient-to-r from-[#D4AF37] to-[#9C7A27] text-[#07140E]",
  advanced: "bg-gradient-to-r from-[#C76A2B] to-[#8F3F14] text-[#F5F1E6]",
  specialized: "bg-gradient-to-r from-[#7C52B5] to-[#4E2C7E] text-[#F5F1E6]"
};

const levelKeys: Record<string, string> = {
  Beginner: "beginner",
  Intermediate: "intermediate",
  Advanced: "advanced",
  Specialized: "specialized"
};

const categoryKeys: Record<string, string> = {
  Quran: "quran",
  "Arabic Language": "arabic",
  Fiqh: "fiqh",
  "Sarf & Nahw": "sarfNahw",
  Hadith: "hadith"
};

const slugToTranslationKey: Record<string, string> = {
  "noorani-qaida": "nooraniQaida",
  "nazra-quran": "nazraQuran",
  "quran-with-tajweed": "quranTajweed",
  "advanced-tajweed": "advancedTajweed",
  "hifz-ul-quran": "hifzQuran",
  "tarjumat-ul-quran": "tarjumatQuran",
  "advanced-tafseer": "advancedTafseer",
  "beginner-arabic": "beginnerArabic",
  "intermediate-arabic": "intermediateArabic",
  "advanced-spoken-arabic": "advancedSpokenArabic",
  "advanced-balaghat": "advancedBalaghat",
  "basic-fiqh": "basicFiqh",
  "intermediate-fiqh": "intermediateFiqh",
  "advanced-fiqh": "advancedFiqh",
  "basic-usool-fiqh": "basicUsoolFiqh",
  "intermediate-usool-fiqh": "intermediateUsoolFiqh",
  "advanced-usool-fiqh": "advancedUsoolFiqh",
  "basic-sarf-nahw": "basicSarfNahw",
  "intermediate-sarf-nahw": "intermediateSarfNahw",
  "advanced-sarf-nahw": "advancedSarfNahw",
  "basic-hadith": "basicHadith",
  "intermediate-hadith": "intermediateHadith",
  "advanced-hadith": "advancedHadith",
  "takhassus-fil-hadith": "takhassusHadith"
};

interface CourseDetailViewProps {
  course: Course;
  relatedCourses: Course[];
}

export default function CourseDetailView({ course, relatedCourses }: CourseDetailViewProps) {
  const { t, isRTL } = useTranslation();

  const levelKey = levelKeys[course.level] || "beginner";
  const categoryKey = categoryKeys[course.category] || "quran";
  const translatedLevel = t(`levels.${levelKey}`) || course.level;
  const translatedCategory = t(`courseCategories.${categoryKey}`) || course.category;

  const translationKey = slugToTranslationKey[course.slug];
  const translatedTitle = translationKey ? t(`courseData.${translationKey}.title`) || course.title : course.title;
  const translatedDescription = translationKey ? t(`courseData.${translationKey}.description`) || course.description : course.description;
  const translatedPrerequisites = translationKey ? t(`courseData.${translationKey}.prerequisites`) || course.prerequisites : course.prerequisites;

  return (
    <main className="min-h-screen bg-[var(--background)] text-[var(--text-primary)] transition-colors duration-300">
      <Navbar />

      {/* Hero Section */}
      <section className="relative pt-28 pb-14 bg-[#08331F] islamic-mesh-dark border-b border-[#D4AF37]/20 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-1/4 w-[420px] h-[420px] rounded-full blur-3xl opacity-25"
          style={{ background: "radial-gradient(circle, rgba(212,175,55,0.28) 0%, transparent 70%)" }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            {/* Breadcrumb */}
            <div className={`flex flex-wrap items-center gap-2 text-xs text-[#8FA397] mb-7 ${isRTL ? "flex-row-reverse" : ""}`}>
              <Link href="/" className="hover:text-[#F3E3AD] transition-colors">
                {t("common.home") || "Home"}
              </Link>
              <ChevronRight className={`w-3.5 h-3.5 text-[#D4AF37]/60 ${isRTL ? "rotate-180" : ""}`} />
              <Link href="/courses" className="hover:text-[#F3E3AD] transition-colors">
                {t("courses.title") || "Courses"}
              </Link>
              <ChevronRight className={`w-3.5 h-3.5 text-[#D4AF37]/60 ${isRTL ? "rotate-180" : ""}`} />
              <span className="text-[#F3E3AD]">{translatedTitle}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
              {/* Content */}
              <div>
                <div className="flex flex-wrap items-center gap-2.5 mb-5">
                  <span className={`${levelColors[levelKey]} text-xs font-semibold px-3.5 py-1 rounded-full`}>
                    {translatedLevel}
                  </span>
                  <span className="bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[#F3E3AD] text-xs font-semibold px-3.5 py-1 rounded-full">
                    {translatedCategory}
                  </span>
                </div>

                <h1 className={`font-display text-[#F5F1E6] text-3xl md:text-4xl lg:text-5xl font-semibold mb-4 leading-tight ${isRTL ? "arabic-text" : ""}`}>
                  {translatedTitle}
                </h1>

                <p className={`text-[#C5D1C8] text-base md:text-lg mb-7 leading-relaxed ${isRTL ? "arabic-text" : ""}`}>
                  {translatedDescription}
                </p>

                <div className={`flex flex-wrap gap-5 text-sm text-[#C5D1C8] mb-8 ${isRTL ? "flex-row-reverse" : ""}`}>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#D4AF37]" />
                    <span>{course.duration}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#2FB572]" />
                    <span>{course.schedule}</span>
                  </div>
                  <div className="flex items-center gap-1.5 tabular-nums">
                    <DollarSign className="w-4 h-4 text-[#D4AF37]" />
                    <span>${course.feeMin}-${course.feeMax}/{t("common.month")}</span>
                  </div>
                </div>

                <div className={`flex flex-wrap gap-4 ${isRTL ? "flex-row-reverse" : ""}`}>
                  <Link
                    href={`/admission?course=${course.id}`}
                    className={`cinematic-sheen inline-flex items-center gap-2 bg-gradient-to-r from-[#E8C96A] via-[#D4AF37] to-[#A88224] text-[#06140E] px-8 py-3.5 rounded-xl font-semibold transition-all shadow-[0_14px_34px_-12px_rgba(212,175,55,0.65)] hover:-translate-y-0.5 ${isRTL ? "flex-row-reverse" : ""}`}
                  >
                    {t("courses.enrollNow") || "Enroll Now"}
                    <ChevronRight className={`w-4 h-4 ${isRTL ? "rotate-180" : ""}`} />
                  </Link>
                  <button className={`glass-emerald hover:brightness-110 border border-[#D4AF37]/40 text-[#F5F1E6] px-6 py-3.5 rounded-xl font-semibold transition-all inline-flex items-center gap-2 ${isRTL ? "flex-row-reverse" : ""}`}>
                    <Play className="w-4 h-4 text-[#D4AF37]" />
                    {t("courses.watchPreview") || "Watch Preview"}
                  </button>
                </div>
              </div>

              {/* 3D Tilted Preview Frame */}
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.6, delay: 0.15 }}
              >
                <TiltCard3D maxTilt={6} className="rounded-2xl">
                  <div className="relative aspect-video rounded-2xl overflow-hidden border border-[#D4AF37]/35 shadow-[0_30px_70px_-25px_rgba(0,0,0,0.9),0_0_40px_-18px_rgba(212,175,55,0.28)]">
                    <Image
                      src={course.image}
                      alt={translatedTitle}
                      fill
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#08331F]/70 via-transparent to-transparent" />
                  </div>
                </TiltCard3D>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Course Details */}
      <section className="py-16 bg-[var(--background)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-7">
              {/* Learning Outcomes */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="glass-gold rounded-2xl p-6 md:p-8 border border-[var(--border)]"
              >
                <h2 className={`font-display text-[var(--text-primary)] text-2xl font-semibold mb-6 flex items-center gap-2.5 ${isRTL ? "flex-row-reverse" : ""}`}>
                  <GraduationCap className="w-6 h-6 text-[var(--gold)]" />
                  {t("courses.learningOutcomes") || "Learning Outcomes"}
                </h2>
                <ul className="space-y-3.5">
                  {course.learningOutcomes.map((outcome, index) => (
                    <li key={index} className={`flex items-start gap-3 ${isRTL ? "flex-row-reverse" : ""}`}>
                      <CheckCircle className={`w-5 h-5 text-[#1A7A4A] dark:text-[#2FB572] flex-shrink-0 mt-0.5 ${isRTL ? "order-2" : ""}`} />
                      <span className={`text-[var(--text-secondary)] leading-relaxed ${isRTL ? "arabic-text text-right" : ""}`}>{outcome}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>

              {/* Core Books */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: 0.08 }}
                className="glass-gold rounded-2xl p-6 md:p-8 border border-[var(--border)]"
              >
                <h2 className={`font-display text-[var(--text-primary)] text-2xl font-semibold mb-6 flex items-center gap-2.5 ${isRTL ? "flex-row-reverse" : ""}`}>
                  <BookOpen className="w-6 h-6 text-[var(--gold)]" />
                  {t("courses.coreBooks") || "Core Books & Materials"}
                </h2>
                <ul className="space-y-3.5">
                  {course.coreBooks.map((book, index) => (
                    <li key={index} className="flex items-center gap-3.5">
                      <div className="w-8 h-8 rounded-lg bg-[var(--gold-soft)] border border-[var(--border)] flex items-center justify-center shrink-0">
                        <span className="text-[var(--gold-text)] font-semibold text-sm tabular-nums">{index + 1}</span>
                      </div>
                      <span className="text-[var(--text-secondary)]">{book}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>

              {/* Prerequisites & Next Steps */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: 0.14 }}
                className="grid grid-cols-1 md:grid-cols-2 gap-6"
              >
                <div className="glass-gold rounded-2xl p-6 border border-[var(--border)]">
                  <h3 className={`font-display text-[var(--gold-text)] font-semibold text-xl mb-3 ${isRTL ? "arabic-text" : ""}`}>
                    {t("courses.prerequisites") || "Prerequisites"}
                  </h3>
                  <p className={`text-[var(--text-secondary)] text-sm leading-relaxed ${isRTL ? "arabic-text" : ""}`}>
                    {course.prerequisites === "None"
                      ? t("courses.noPrerequisites") || "No prior knowledge required. Suitable for beginners."
                      : translatedPrerequisites}
                  </p>
                </div>
                <div className="glass-gold rounded-2xl p-6 border border-[var(--border)]">
                  <h3 className={`font-display text-[var(--gold-text)] font-semibold text-xl mb-3 ${isRTL ? "arabic-text" : ""}`}>
                    {t("courses.nextCourse") || "Next Recommended Course"}
                  </h3>
                  <p className={`text-[var(--text-secondary)] text-sm leading-relaxed ${isRTL ? "arabic-text" : ""}`}>
                    {course.nextCourse}
                  </p>
                </div>
              </motion.div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Enrollment Card */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="glass-gold rounded-2xl p-6 sm:p-7"
              >
                <h3 className={`font-display text-2xl font-semibold text-[var(--text-primary)] mb-3 ${isRTL ? "arabic-text" : ""}`}>
                  {t("courses.readyToStart") || "Ready to Start Learning?"}
                </h3>
                <p className={`text-[var(--text-secondary)] mb-6 text-sm leading-relaxed ${isRTL ? "arabic-text" : ""}`}>
                  {t("courses.joinStudents") || "Join thousands of students worldwide learning authentic Islamic knowledge."}
                </p>
                <div className="space-y-3">
                  <Link
                    href={`/admission?course=${course.id}`}
                    className="cinematic-sheen block w-full bg-gradient-to-r from-[#E8C96A] via-[#D4AF37] to-[#A88224] text-[#06140E] text-center py-3 rounded-xl font-semibold transition-all shadow-lg"
                  >
                    {t("courses.enrollNow") || "Enroll Now"}
                  </Link>
                  <Link
                    href="/contact"
                    className="block w-full bg-[var(--surface-subtle)] hover:bg-[var(--surface-subtle-hover)] border border-[var(--border)] text-[var(--text-primary)] text-center py-3 rounded-xl font-semibold transition-colors"
                  >
                    {t("courses.askQuestion") || "Ask a Question"}
                  </Link>
                </div>
              </motion.div>

              {/* Course Info Card */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: 0.08 }}
                className="glass-gold rounded-2xl p-6 border border-[var(--border)]"
              >
                <h3 className={`font-display text-[var(--text-primary)] text-xl font-semibold mb-5 ${isRTL ? "arabic-text" : ""}`}>
                  {t("courses.courseDetails") || "Course Details"}
                </h3>
                <div className="space-y-3.5 text-sm">
                  <div className={`flex justify-between ${isRTL ? "flex-row-reverse" : ""}`}>
                    <span className="text-[var(--text-muted)]">{t("courses.category") || "Category"}</span>
                    <span className="text-[var(--text-primary)] font-medium">{translatedCategory}</span>
                  </div>
                  <div className={`flex justify-between ${isRTL ? "flex-row-reverse" : ""}`}>
                    <span className="text-[var(--text-muted)]">{t("courses.level") || "Level"}</span>
                    <span className="text-[var(--text-primary)] font-medium">{translatedLevel}</span>
                  </div>
                  <div className={`flex justify-between ${isRTL ? "flex-row-reverse" : ""}`}>
                    <span className="text-[var(--text-muted)]">{t("courses.duration") || "Duration"}</span>
                    <span className="text-[var(--text-primary)] font-medium">{course.duration}</span>
                  </div>
                  <div className={`flex justify-between ${isRTL ? "flex-row-reverse" : ""}`}>
                    <span className="text-[var(--text-muted)]">{t("courses.schedule") || "Schedule"}</span>
                    <span className="text-[var(--text-primary)] font-medium">{course.schedule.split("·")[0]}</span>
                  </div>
                  <div className="pt-4 border-t border-[var(--border)]">
                    <span className={`text-[var(--text-muted)] ${isRTL ? "block text-right" : ""}`}>
                      {t("courses.monthlyFee") || "Monthly Fee"}
                    </span>
                    <p className={`font-display text-3xl font-bold text-emerald-gold dark:text-gold-gradient mt-1 tabular-nums ${isRTL ? "text-right" : ""}`}>
                      ${course.feeMin}-${course.feeMax}
                    </p>
                    <p className={`text-[var(--text-muted)] text-xs ${isRTL ? "text-right" : ""}`}>
                      {t("courses.usdPerMonth") || "USD per month"}
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Related Courses */}
      {relatedCourses.length > 0 && (
        <section className="py-16 bg-[var(--background-green)] border-t border-[var(--border)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h2 className={`font-display text-[var(--text-primary)] text-3xl font-semibold mb-8 ${isRTL ? "arabic-text" : ""}`}>
              {t("courses.relatedIn") || "Related Courses in"} {translatedCategory}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {relatedCourses.map((relatedCourse) => (
                <TiltCard3D key={relatedCourse.id} maxTilt={6} className="rounded-2xl">
                  <Link
                    href={`/courses/${relatedCourse.slug}`}
                    className="block glass-gold rounded-2xl overflow-hidden border border-[var(--border)] hover:border-[var(--gold)] transition-all group"
                  >
                    <div className="relative h-44 overflow-hidden">
                      <Image
                        src={relatedCourse.image}
                        alt={relatedCourse.title}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0D4D2F]/80 via-[#0D4D2F]/25 to-transparent" />
                      <span className={`absolute top-3 left-3 ${levelColors[levelKeys[relatedCourse.level] || "beginner"]} text-[11px] font-semibold px-2.5 py-1 rounded-full`}>
                        {t(`levels.${levelKeys[relatedCourse.level] || "beginner"}`) || relatedCourse.level}
                      </span>
                    </div>
                    <div className="p-5">
                      <h3 className="font-display text-[var(--text-primary)] text-xl font-semibold mb-1.5 group-hover:text-[var(--gold-text)] transition-colors">
                        {relatedCourse.title}
                      </h3>
                      <p className="text-[var(--text-muted)] text-sm tabular-nums">
                        {relatedCourse.duration} · ${relatedCourse.feeMin}-${relatedCourse.feeMax}/mo
                      </p>
                    </div>
                  </Link>
                </TiltCard3D>
              ))}
            </div>
          </div>
        </section>
      )}

      <Footer />
    </main>
  );
}
