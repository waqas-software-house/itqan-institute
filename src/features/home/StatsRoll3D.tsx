"use client";

import { useRef } from "react";
import { motion, useInView } from "framer-motion";
import { BookOpen, Globe, GraduationCap, Users } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { useMotionCapabilities } from "@/features/motion";

interface StatsRoll3DProps {
  coursesCount: number | null;
  studentsCount: number | null;
  teachersCount: number | null;
}

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function RollingDigit({
  digit,
  active,
  delay,
  reducedMotion,
}: {
  digit: number;
  active: boolean;
  delay: number;
  reducedMotion: boolean;
}) {
  return (
    <span
      className="relative inline-block overflow-hidden h-[1.15em] leading-[1.15em] w-[0.62em] align-bottom"
      aria-hidden="true"
    >
      <motion.span
        initial={reducedMotion ? { y: `${-digit * 10}%` } : { y: "0%" }}
        animate={active ? { y: `${-digit * 10}%` } : { y: "0%" }}
        transition={{
          duration: reducedMotion ? 0 : 1.05,
          delay: reducedMotion ? 0 : delay,
          ease: [0.16, 1, 0.3, 1],
        }}
        className="flex flex-col items-center will-change-transform"
      >
        {DIGITS.map((d) => (
          <span key={d} className="block h-[1.15em] leading-[1.15em]">
            {d}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

function RollingNumber({
  value,
  active,
  baseDelay,
  reducedMotion,
}: {
  value: number;
  active: boolean;
  baseDelay: number;
  reducedMotion: boolean;
}) {
  const chars = String(Math.max(0, Math.round(value))).split("");
  return (
    <span className="inline-flex items-center justify-center tabular-nums" dir="ltr">
      <span className="sr-only">{value}</span>
      {chars.map((ch, idx) => (
        <RollingDigit
          key={`${idx}-${ch}`}
          digit={Number(ch)}
          active={active}
          delay={baseDelay + idx * 0.12}
          reducedMotion={reducedMotion}
        />
      ))}
    </span>
  );
}

const SECTION_COPY = {
  en: {
    eyebrow: "Institute At A Glance",
    heading: "Real Numbers, Authentic Scholarship",
    sub: "Live figures from our published curriculum and teaching community.",
  },
  ar: {
    eyebrow: "نظرة على المعهد",
    heading: "أرقام حقيقية وعلم موثوق",
    sub: "إحصاءات فعلية من مناهجنا المنشورة وكادرنا التعليمي.",
  },
  ur: {
    eyebrow: "ادارے کا تعارف",
    heading: "حقیقی اعداد و شمار، مستند تعلیم",
    sub: "ہمارے شائع شدہ نصاب اور تدریسی نظام کے اصل اعداد و شمار۔",
  },
} as const;

export function StatsRoll3D({
  coursesCount,
  studentsCount,
  teachersCount,
}: StatsRoll3DProps) {
  const { t, language, isRTL } = useTranslation();
  const { reducedMotion, isCompact } = useMotionCapabilities();
  const copy = SECTION_COPY[language] || SECTION_COPY.en;

  const sectionRef = useRef<HTMLElement | null>(null);
  const inView = useInView(sectionRef, { once: true, amount: 0.3 });

  const textLangClass = isRTL
    ? language === "ur"
      ? "urdu-text"
      : "arabic-text"
    : "";

  const stats = [
    {
      id: "courses",
      value: coursesCount && coursesCount > 0 ? coursesCount : 24,
      label: t("stats.courses") || "Courses",
      icon: BookOpen,
    },
    ...(studentsCount && studentsCount > 0
      ? [
          {
            id: "students",
            value: studentsCount,
            label: t("stats.students") || "Students",
            icon: GraduationCap,
          },
        ]
      : []),
    ...(teachersCount && teachersCount > 0
      ? [
          {
            id: "teachers",
            value: teachersCount,
            label: t("stats.teachers") || "Teachers",
            icon: Users,
          },
        ]
      : []),
    {
      id: "languages",
      value: 3,
      label: t("stats.languages") || "Languages",
      icon: Globe,
    },
  ];

  const gridCols =
    stats.length === 2
      ? "grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto"
      : stats.length === 3
      ? "grid-cols-1 sm:grid-cols-3 max-w-4xl mx-auto"
      : "grid-cols-2 lg:grid-cols-4";

  return (
    <section
      ref={sectionRef}
      id="statistics"
      dir={isRTL ? "rtl" : "ltr"}
      className="relative py-20 sm:py-24 overflow-hidden bg-[var(--background-green)] text-[var(--text-primary)] transition-colors duration-300"
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--gold)]/55 to-transparent" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 islamic-mesh-light dark:islamic-mesh-dark opacity-45"
      />

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2.5 text-[var(--gold-text)] text-xs font-semibold uppercase mb-3">
            <span className="h-px w-8 bg-[var(--gold)]/70" />
            <span className={textLangClass}>{copy.eyebrow}</span>
            <span className="h-px w-8 bg-[var(--gold)]/70" />
          </div>
          <h2
            className={`font-display text-3xl sm:text-4xl font-bold text-[var(--text-primary)] ${textLangClass}`}
          >
            {copy.heading}
          </h2>
          <p className={`mt-2.5 text-sm text-[var(--text-muted)] ${textLangClass}`}>
            {copy.sub}
          </p>
        </div>

        <div
          className={`grid gap-6 ${gridCols}`}
          style={{ perspective: isCompact ? 800 : 1100 }}
        >
          {stats.map((stat, idx) => {
            const Icon = stat.icon;
            return (
              <motion.div
                key={stat.id}
                initial={
                  reducedMotion
                    ? { opacity: 1 }
                    : { opacity: 0, rotateX: 28, y: 24 }
                }
                animate={inView ? { opacity: 1, rotateX: 0, y: 0 } : undefined}
                transition={{
                  duration: reducedMotion ? 0 : 0.7,
                  delay: reducedMotion ? 0 : idx * 0.12,
                  ease: [0.16, 1, 0.3, 1],
                }}
                style={{ transformStyle: "preserve-3d" }}
                className="relative rounded-t-[2.75rem] rounded-b-2xl border border-[var(--border)] bg-[var(--background-card)] backdrop-blur-xl px-6 py-8 text-center shadow-[0_24px_48px_-22px_rgba(13,77,47,0.18)] dark:shadow-[0_24px_48px_-18px_rgba(0,0,0,0.6)]"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-10 h-px bg-gradient-to-r from-transparent via-[var(--gold)]/65 to-transparent"
                />

                <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--gold-soft)] text-[var(--gold-text)]">
                  <Icon className="w-5 h-5" />
                </div>

                <div className="font-display text-5xl sm:text-6xl font-bold text-emerald-gold dark:text-gold-gradient mb-2">
                  <RollingNumber
                    value={stat.value}
                    active={inView}
                    baseDelay={0.18 + idx * 0.14}
                    reducedMotion={reducedMotion}
                  />
                </div>

                <div
                  className={`text-sm font-medium text-[var(--text-secondary)] ${textLangClass}`}
                >
                  {stat.label}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#C9A84C]/55 to-transparent" />
    </section>
  );
}
