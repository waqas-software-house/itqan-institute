"use client";

import Image from "next/image";
import Link from "next/link";
import { Clock, BookOpen, ChevronRight } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { TiltCard3D } from "@/features/motion";
import type { LiveCourse } from "./normalizeCourse";

const levelKeys: Record<string, string> = {
  Beginner: "beginner",
  Intermediate: "intermediate",
  Advanced: "advanced",
  Specialized: "specialized",
};

const categoryKeys: Record<string, string> = {
  Quran: "quran",
  "Arabic Language": "arabic",
  Fiqh: "fiqh",
  "Sarf & Nahw": "sarfNahw",
  Hadith: "hadith",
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
  "takhassus-fil-hadith": "takhassusHadith",
};

interface CourseCard3DProps {
  course: LiveCourse;
  isActive?: boolean;
  enableTilt?: boolean;
  onCardClick?: (e: React.MouseEvent) => void;
}

export function CourseCard3D({
  course,
  isActive = true,
  enableTilt = true,
  onCardClick,
}: CourseCard3DProps) {
  const { t, isRTL, language } = useTranslation();

  const levelKey = levelKeys[course.level] || "beginner";
  const categoryKey = categoryKeys[course.category] || "quran";
  const translatedLevel = t(`levels.${levelKey}`) || course.level;
  const translatedCategory =
    t(`courseCategories.${categoryKey}`) || course.category;

  const translationKey = slugToTranslationKey[course.slug];
  const localizedDbTitle =
    language === "ar"
      ? course.titleAr
      : language === "ur"
        ? course.titleUr
        : undefined;
  const translatedTitle =
    localizedDbTitle ||
    (translationKey ? t(`courseData.${translationKey}.title`) : "") ||
    course.title;
  const translatedDescription =
    (translationKey ? t(`courseData.${translationKey}.description`) : "") ||
    course.description;

  const cardInner = (
    <Link
      href={`/courses/${course.slug}`}
      onClick={onCardClick}
      draggable={false}
      className={`group relative h-full flex flex-col rounded-2xl overflow-hidden bg-[var(--background-card)] transition-all duration-300 border select-none ${
        isActive
          ? "border-[#C9A84C]/60 shadow-[0_24px_50px_-18px_rgba(13,77,47,0.34),0_0_24px_-10px_rgba(201,168,76,0.28)]"
          : "border-[var(--border)] shadow-[0_14px_30px_-18px_rgba(13,77,47,0.22)]"
      }`}
    >
      {/* Image */}
      <div className="relative h-44 sm:h-48 overflow-hidden bg-[#0D4D2F] shrink-0">
        <Image
          src={course.image}
          alt={translatedTitle}
          fill
          draggable={false}
          sizes="(max-width: 768px) 85vw, (max-width: 1200px) 45vw, 340px"
          className="object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D4D2F]/80 via-[#0D4D2F]/20 to-transparent" />
        <div className="absolute bottom-3 inset-x-4 flex items-center justify-between text-[11px] font-medium text-white/95">
          <span className="font-mono tracking-wide text-[#F3E3AD]">
            {course.code}
          </span>
          <span>{translatedLevel}</span>
        </div>
      </div>

      {/* Content — clean unboxed metadata */}
      <div className="p-5 flex flex-col flex-grow relative">
        <div className="gold-rule absolute top-0 left-5 right-5 opacity-60" />

        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--gold-text)] uppercase tracking-wider mb-1.5">
          <span>{translatedCategory}</span>
        </div>

        <h3 className="font-display text-[var(--text-primary)] font-bold text-xl leading-snug mb-2 line-clamp-2 group-hover:text-[var(--gold-text)] transition-colors">
          {translatedTitle}
        </h3>

        <p className="text-[var(--text-muted)] text-xs sm:text-sm mb-4 line-clamp-2 leading-relaxed flex-grow">
          {translatedDescription}
        </p>

        {/* Quiet Inline Meta */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)] mb-3.5">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-[#9C7A27] shrink-0" />
            <span>{course.duration}</span>
          </span>
          <span aria-hidden="true" className="text-[#C9A84C]">
            ·
          </span>
          <span className="inline-flex items-center gap-1 truncate max-w-[140px]">
            <BookOpen className="w-3.5 h-3.5 text-[#1A7A4A] shrink-0" />
            <span className="truncate">{course.schedule.split("·")[0]}</span>
          </span>
        </div>

        {/* Fee & Action */}
        <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--border)]">
          <div className="flex items-baseline gap-0.5 tabular-nums">
            <span className="text-[#0D4D2F] dark:text-[#F3E3AD] font-display font-bold text-xl">
              ${course.feeMin}
            </span>
            <span className="text-[var(--text-muted)] text-xs">
              -{course.feeMax}
            </span>
            <span className="text-[var(--text-muted)] text-[11px] ml-0.5">
              /{t("courses.month") || "mo"}
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1 text-xs font-bold text-[#0D4D2F] dark:text-[#F3E3AD] group-hover:text-[#9C7A27] transition-colors whitespace-nowrap ${
              isRTL ? "flex-row-reverse" : ""
            }`}
          >
            <span>{t("courses.viewDetails") || "View Details"}</span>
            <ChevronRight
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                isRTL
                  ? "rotate-180 group-hover:-translate-x-0.5"
                  : "group-hover:translate-x-0.5"
              }`}
            />
          </span>
        </div>
      </div>
    </Link>
  );

  if (!enableTilt) {
    return <div className="h-full rounded-2xl">{cardInner}</div>;
  }

  return (
    <TiltCard3D maxTilt={isActive ? 6 : 0} className="h-full rounded-2xl">
      {cardInner}
    </TiltCard3D>
  );
}
