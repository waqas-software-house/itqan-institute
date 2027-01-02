"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { Clock, BookOpen, ChevronRight, Filter, Loader2 } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { useTranslation } from "@/hooks/use-translation";
import { Carousel3D, TiltCard3D } from "@/components/cinematic";

interface Course {
  id: string;
  title: string;
  slug: string;
  level: string;
  category: string;
  description: string;
  duration: string;
  schedule: string;
  fee_min: number;
  fee_max: number;
  prerequisites: string;
  image_url: string;
  core_books: string;
  next_course: string;
  display_order: number;
}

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

function CourseCard({
  course,
  index,
  isRTL,
  t,
  isActive = true,
}: {
  course: Course;
  index: number;
  isRTL: boolean;
  t: (key: string) => string;
  isActive?: boolean;
}) {
  const levelKey = levelKeys[course.level] || "beginner";
  const categoryKey = categoryKeys[course.category] || "quran";
  const translatedLevel = t(`levels.${levelKey}`) || course.level;
  const translatedCategory = t(`courseCategories.${categoryKey}`) || course.category;

  const translationKey = slugToTranslationKey[course.slug];
  const translatedTitle = translationKey ? t(`courseData.${translationKey}.title`) || course.title : course.title;
  const translatedDescription = translationKey ? t(`courseData.${translationKey}.description`) || course.description : course.description;
  const translatedPrerequisites = translationKey ? t(`courseData.${translationKey}.prerequisites`) || course.prerequisites : course.prerequisites;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.45, delay: Math.min(index, 7) * 0.04 }}
      className="h-full"
    >
      <TiltCard3D maxTilt={isActive ? 6 : 0} className="h-full rounded-2xl">
        <div
          className={`group glass-gold cinematic-sheen rounded-2xl overflow-hidden transition-all duration-300 flex flex-col h-full ${
            isActive
              ? "border-[#D4AF37]/25 hover:border-[#D4AF37]/60"
              : "border-white/10"
          }`}
        >
          {/* Image Container */}
          <div className="relative h-48 overflow-hidden bg-[#0A3B24]">
            <Image
              src={course.image_url || `/courses/${course.slug}.png`}
              alt={course.title}
              fill
              className="object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
              onError={(e) => {
                (e.target as HTMLImageElement).src = "/courses/placeholder.png";
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D4D2F] via-[#0D4D2F]/30 to-transparent" />

            {/* Level Badge */}
            <div className={`absolute top-3.5 ${isRTL ? "right-3.5" : "left-3.5"}`}>
              <span className={`${levelColors[levelKey]} text-[11px] font-semibold px-3 py-1 rounded-full shadow-md`}>
                {translatedLevel}
              </span>
            </div>

            {/* Category Badge */}
            <div className={`absolute top-3.5 ${isRTL ? "left-3.5" : "right-3.5"}`}>
              <span className="bg-[#0D4D2F]/80 backdrop-blur-md border border-[#D4AF37]/30 text-[#F3E3AD] text-[11px] font-medium px-2.5 py-1 rounded-full">
                {translatedCategory}
              </span>
            </div>
          </div>

          {/* Content */}
          <div className="p-5 flex flex-col flex-grow relative">
            <div className="gold-rule absolute top-0 left-5 right-5 opacity-40" />

            <h3
              className={`font-display text-[#F5F1E6] font-semibold text-xl mb-2 line-clamp-2 group-hover:text-[#F3E3AD] transition-colors ${
                isRTL ? "arabic-text" : ""
              }`}
            >
              {translatedTitle}
            </h3>

            <p
              className={`text-[#A7B6AD] text-sm mb-3 line-clamp-2 flex-grow leading-relaxed ${
                isRTL ? "arabic-text" : ""
              }`}
            >
              {translatedDescription}
            </p>

            {/* Meta Info */}
            <div
              className={`flex flex-wrap items-center gap-2.5 text-xs text-[#C5D1C8] mb-3 ${
                isRTL ? "flex-row-reverse" : ""
              }`}
            >
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>{course.duration}</span>
              </span>
              <span aria-hidden="true" className="text-[#D4AF37]/40">·</span>
              <span className="inline-flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5 text-[#2FB572]" />
                <span>{course.schedule?.split("·")[0]}</span>
              </span>
            </div>

            {/* Prerequisites */}
            {course.prerequisites && course.prerequisites !== "None" && (
              <p className={`text-[#8FA397] text-xs mb-3 ${isRTL ? "arabic-text" : ""}`}>
                <span className="font-medium text-[#C5D1C8]">{t("courses.pre") || "Pre"}:</span>{" "}
                {translatedPrerequisites}
              </p>
            )}

            {/* Fee */}
            <div className={`flex items-center justify-between mb-4 pt-3 border-t border-white/[0.08] tabular-nums ${isRTL ? "flex-row-reverse" : ""}`}>
              <div className="text-gold-gradient font-display font-bold text-xl">
                ${course.fee_min}-${course.fee_max}
                <span className="text-[#8FA397] text-xs font-body font-normal ml-0.5">
                  /{t("common.month")}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className={`grid grid-cols-2 gap-2.5 w-full ${isRTL ? "flex-row-reverse" : ""}`}>
              <Link
                href={`/courses/${course.slug}`}
                className="flex items-center justify-center gap-1 bg-white/[0.05] hover:bg-[#143D2B] border border-[#D4AF37]/25 hover:border-[#D4AF37]/55 text-[#F5F1E6] py-2.5 rounded-xl font-semibold text-xs transition-all duration-200"
              >
                {t("courses.details") || "Details"}
              </Link>
              <Link
                href={`/admission?course=${course.id}`}
                className="flex items-center justify-center gap-1 bg-gradient-to-r from-[#E8C96A] to-[#B08826] hover:brightness-105 text-[#06140E] py-2.5 rounded-xl font-semibold text-xs transition-all duration-200 group/btn shadow-md"
              >
                {t("courses.enroll") || "Enroll"}
                <ChevronRight
                  className={`w-3.5 h-3.5 transition-transform ${
                    isRTL ? "group-hover/btn:-translate-x-0.5 rotate-180" : "group-hover/btn:translate-x-0.5"
                  }`}
                />
              </Link>
            </div>
          </div>
        </div>
      </TiltCard3D>
    </motion.div>
  );
}

interface Particle {
  id: number;
  x: number;
  y: number;
  delay: number;
  duration: number;
}

export default function CoursesPage() {
  const { t, isRTL } = useTranslation();
  const [particles, setParticles] = useState<Particle[]>([]);

  useEffect(() => {
    setParticles(
      Array.from({ length: 6 }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        y: Math.random() * 100,
        delay: Math.random() * 2,
        duration: 15 + Math.random() * 10
      }))
    );
  }, []);

  const categories = [
    { id: "all", label: t("categories.all") || "All Courses" },
    { id: "Quran", label: t("categories.quran") || "Quran" },
    { id: "Arabic Language", label: t("categories.arabic") || "Arabic" },
    { id: "Fiqh", label: t("categories.fiqh") || "Fiqh" },
    { id: "Sarf & Nahw", label: t("categories.sarfNahw") || "Sarf & Nahw" },
    { id: "Hadith", label: t("categories.hadith") || "Hadith" }
  ];

  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedLevel, setSelectedLevel] = useState("");

  const fetchCourses = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const params = new URLSearchParams();
      if (selectedCategory && selectedCategory !== "all") params.append("category", selectedCategory);
      if (selectedLevel) params.append("level", selectedLevel);

      console.log("Fetching courses...");
      const response = await fetch(`/api/courses?${params}`);
      const data = await response.json();

      console.log("API response:", data);

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch courses");
      }

      if (!data.courses || !Array.isArray(data.courses)) {
        console.error("Invalid courses data:", data);
        throw new Error("Invalid data format from API");
      }

      setCourses(data.courses);
    } catch (err: unknown) {
      console.error("Fetch error:", err);
      setError(err instanceof Error ? err.message : "Failed to load courses");
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, selectedLevel]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  return (
    <div className="min-h-screen bg-[#0D4D2F]">
      <Navbar />

      {/* Cinematic Hero Section */}
      <section className="relative pt-32 pb-20 min-h-[48vh] flex items-center overflow-hidden bg-[#08331F]">
        <div className="absolute inset-0 z-0">
          <Image
            src="/courses-hero.png"
            alt={t("courses.allCourses") || "All Courses"}
            fill
            className="object-cover opacity-35"
            priority
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(145deg, rgba(9, 52, 32, 0.94) 0%, rgba(20, 105, 65, 0.84) 50%, rgba(10, 58, 36, 0.96) 100%)"
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(212, 175, 55, 0.16) 0%, transparent 62%)"
            }}
          />
          <div className="absolute inset-0 islamic-mesh-dark opacity-60" />

          {particles.map((particle) => (
            <motion.div
              key={particle.id}
              className="absolute w-1.5 h-1.5 rounded-full bg-[#D4AF37]/40"
              style={{ left: `${particle.x}%`, top: `${particle.y}%` }}
              animate={{ y: [-18, 18, -18], x: [-8, 8, -8], opacity: [0.2, 0.55, 0.2] }}
              transition={{ duration: particle.duration, delay: particle.delay, repeat: Infinity, ease: "easeInOut" }}
            />
          ))}

          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0D4D2F] to-transparent" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          >
            <p className="arabic-text text-[#D4AF37] text-xl md:text-2xl lg:text-3xl leading-relaxed mb-4">
              {t("hero.bismillah")}
            </p>

            <div className="inline-flex items-center gap-2.5 text-[#F3E3AD]/85 text-xs font-semibold uppercase tracking-[0.2em] mb-4">
              <span className="h-px w-8 bg-[#D4AF37]/50" />
              <span>{t("courses.ourPrograms") || "Our Programs"}</span>
              <span className="h-px w-8 bg-[#D4AF37]/50" />
            </div>

            <h1
              className={`font-display text-4xl md:text-5xl lg:text-6xl font-semibold mb-4 ${isRTL ? "arabic-text" : ""}`}
              style={{ textShadow: "0 10px 40px rgba(0,0,0,0.65)" }}
            >
              <span className="bg-gradient-to-br from-white via-[#F5F1E6] to-[#D4AF37] bg-clip-text text-transparent">
                {loading ? (t("courses.allCourses") || "All Courses") : `All ${courses.length} Courses`}
              </span>
            </h1>

            <p className={`text-[#C5D1C8] text-base md:text-lg max-w-2xl mx-auto leading-relaxed ${isRTL ? "arabic-text" : ""}`}>
              {t("courses.description") || "Complete Islamic curriculum from beginner to specialization level"}
            </p>
          </motion.div>
        </div>

        {/* Subtle Architectural Rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden md:block absolute bottom-10 left-10 w-24 h-24 rounded-full border border-[#D4AF37]/20 animate-rotate-slow"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none hidden md:block absolute top-28 right-10 w-32 h-32 rounded-full border border-[#D4AF37]/15 animate-rotate-slow"
          style={{ animationDirection: "reverse" }}
        />
      </section>

      {/* Glass Filters Bar */}
      <section className="py-6 bg-[#0A3F27] border-y border-[#D4AF37]/20 sticky top-16 z-30 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className={`flex flex-wrap items-center gap-3.5 ${isRTL ? "flex-row-reverse" : ""}`}>
            <div className="flex items-center gap-2 text-[#D4AF37]">
              <Filter className="w-4 h-4" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                {t("common.filter") || "Filter"}
              </span>
            </div>

            {/* Category Filter */}
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200 whitespace-nowrap ${
                    selectedCategory === cat.id
                      ? "bg-gradient-to-r from-[#E8C96A] to-[#B08826] text-[#06140E] shadow-md"
                      : "bg-white/[0.04] border border-[#D4AF37]/20 text-[#C5D1C8] hover:border-[#D4AF37]/50 hover:text-[#F3E3AD]"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Level Filter */}
            <select
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value)}
              className="px-4 py-2 rounded-xl bg-[#0B1B15] border border-[#D4AF37]/25 text-[#F5F1E6] text-xs font-medium focus:outline-none focus:border-[#D4AF37]"
            >
              <option value="">{t("courses.allLevels") || "All Levels"}</option>
              <option value="Beginner">{t("courses.beginner") || "Beginner"}</option>
              <option value="Intermediate">{t("courses.intermediate") || "Intermediate"}</option>
              <option value="Advanced">{t("courses.advanced") || "Advanced"}</option>
              <option value="Specialized">{t("courses.specialized") || "Specialized"}</option>
            </select>
          </div>
        </div>
      </section>

      {/* Courses 3D Carousel / Grid Section */}
      <section className="py-16 bg-[#0D4D2F] islamic-mesh-dark">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {loading ? (
            <div className="flex items-center justify-center py-24">
              <Loader2 className="w-8 h-8 animate-spin text-[#D4AF37]" />
            </div>
          ) : error ? (
            <div className="text-center py-20 text-red-400 glass-gold rounded-2xl p-8">{error}</div>
          ) : courses.length === 0 ? (
            <div className="text-center py-20 text-[#A7B6AD] glass-gold rounded-2xl p-8">
              {t("courses.noCourses") || "No courses found"}
            </div>
          ) : (
            <Carousel3D
              items={courses}
              getKey={(course) => course.id}
              defaultView="grid"
              isRTL={isRTL}
              gridClassName="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
              renderItem={(course, idx, isActive) => (
                <CourseCard course={course} index={idx} isRTL={isRTL} t={t} isActive={isActive} />
              )}
            />
          )}
        </div>
      </section>

      {/* Progression Path Info */}
      <section className="relative py-20 bg-[#0A3F27] border-t border-[#D4AF37]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.55 }}
            className="text-center mb-12"
          >
            <h2 className={`font-display text-[#F5F1E6] text-3xl md:text-4xl font-semibold mb-3 ${isRTL ? "arabic-text" : ""}`}>
              {t("courses.learningPaths") || "Learning Progression Paths"}
            </h2>
            <p className={`text-[#A7B6AD] max-w-2xl mx-auto ${isRTL ? "arabic-text" : ""}`}>
              {t("courses.learningPathsDesc") || "Follow our structured curriculum designed to take you from foundational knowledge to scholarly specialization"}
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-5">
            {[
              {
                discipline: t("disciplines.quran") || "Quran",
                path: t("paths.quran") || "Noorani Qaida → Nazra → Tajweed → Hifz → Tafseer",
                courses: 7,
                color: "#2FB572"
              },
              {
                discipline: t("disciplines.arabic") || "Arabic",
                path: t("paths.arabic") || "Beginner → Intermediate → Advanced Spoken → Balaghat",
                courses: 4,
                color: "#38C480"
              },
              {
                discipline: t("disciplines.fiqh") || "Fiqh",
                path: t("paths.fiqh") || "Basic (Qudoori) → Int. (Kanz) → Adv. (Hidaya)",
                courses: 6,
                color: "#D4AF37"
              },
              {
                discipline: t("disciplines.sarfNahw") || "Sarf & Nahw",
                path: t("paths.sarfNahw") || "Irshad-us-Sarf → Ilm-us-Sigha → Sharah al-Jami",
                courses: 3,
                color: "#7BA591"
              },
              {
                discipline: t("disciplines.hadith") || "Hadith",
                path: t("paths.hadith") || "Riyadh-us-Saliheen → Mishkat → Bukhari → Takhassus",
                courses: 4,
                color: "#E8C96A"
              }
            ].map((item, index) => (
              <motion.div
                key={item.discipline}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: index * 0.07 }}
              >
                <TiltCard3D maxTilt={6} className="h-full rounded-2xl">
                  <div className="glass-gold p-6 rounded-2xl border border-[#D4AF37]/20 hover:border-[#D4AF37]/50 h-full transition-colors">
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center mb-4 border border-white/10"
                      style={{ backgroundColor: `${item.color}1F` }}
                    >
                      <span className="font-display text-2xl font-bold tabular-nums" style={{ color: item.color }}>
                        {item.courses}
                      </span>
                    </div>
                    <h3 className={`font-display text-[#F5F1E6] font-semibold text-xl mb-2 ${isRTL ? "arabic-text" : ""}`}>
                      {item.discipline}
                    </h3>
                    <p className={`text-[#A7B6AD] text-sm leading-relaxed ${isRTL ? "arabic-text" : ""}`}>
                      {item.path}
                    </p>
                  </div>
                </TiltCard3D>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
