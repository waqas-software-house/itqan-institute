"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { Award, GraduationCap, RotateCw, ArrowRight } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { useMotionCapabilities } from "@/features/motion";
import type { PublicTeacher } from "@/app/api/public/homepage/route";

interface TeachersFlipSectionProps {
  liveTeachers: PublicTeacher[];
}

interface TeacherCardData {
  id: string;
  name: string;
  role: string;
  summary: string;
  details: string[];
  photoUrl: string | null;
  href?: string;
}

const SECTION_COPY = {
  en: {
    eyebrow: "Scholarly Supervision",
    heading: "Our Teachers & Scholars",
    tapHint: "Hover or tap card to view credentials",
    flipBack: "Tap to return",
    readProfile: "View Full Profile",
    credentialsTitle: "Credentials & Expertise",
    facultyRole: "Faculty Instructor",
  },
  ar: {
    eyebrow: "الإشراف العلمي",
    heading: "أساتذتنا وعلماؤنا",
    tapHint: "مرّر المؤشر أو اضغط على البطاقة لعرض المؤهلات",
    flipBack: "اضغط للعودة",
    readProfile: "عرض الملف الكامل",
    credentialsTitle: "المؤهلات والخبرات",
    facultyRole: "مدرس في المعهد",
  },
  ur: {
    eyebrow: "علمی نگرانی",
    heading: "ہمارے اساتذہ اور علماء",
    tapHint: "اسناد دیکھنے کے لیے کارڈ پر جائیں یا دبائیں",
    flipBack: "واپس مڑنے کے لیے دبائیں",
    readProfile: "مکمل تعارف دیکھیں",
    credentialsTitle: "اسناد اور مہارت",
    facultyRole: "تدریسی رکن",
  },
} as const;

export function TeachersFlipSection({ liveTeachers }: TeachersFlipSectionProps) {
  const { t, language, isRTL } = useTranslation();
  const { reducedMotion, isTouch } = useMotionCapabilities();
  const copy = SECTION_COPY[language] || SECTION_COPY.en;

  const [flippedMap, setFlippedMap] = useState<Record<string, boolean>>({});

  const textLangClass = isRTL
    ? language === "ur"
      ? "urdu-text"
      : "arabic-text"
    : "";

  const cards: TeacherCardData[] =
    liveTeachers.length > 0
      ? liveTeachers.map((teacher) => ({
          id: teacher.id,
          name: teacher.full_name,
          role: teacher.specialization || copy.facultyRole,
          summary:
            teacher.credentials ||
            teacher.specialization ||
            copy.facultyRole,
          details: [teacher.credentials, teacher.bio].filter(
            (v): v is string => Boolean(v)
          ),
          photoUrl: teacher.photo_url,
        }))
      : [
          {
            id: "head-scholar",
            name: t("about.scholar.name") || "Dr. Noor Ur Rahman Hazarvi",
            role: t("about.scholar.subtitle") || "Scholarly Supervision",
            summary:
              t("about.scholar.credentials.phd") ||
              "PhD — International Islamic University Islamabad",
            details: [
              t("about.scholar.credentials.phd"),
              t("about.scholar.credentials.rashidHead"),
              t("about.scholar.credentials.haqqaniaMember"),
              t("about.scholar.credentials.ghazaliCoordinator"),
            ].filter(Boolean),
            photoUrl: "/Dr_Noorurrahman_hazarvi.jpeg",
            href: "/about",
          },
        ];

  if (cards.length === 0) return null;

  const toggleFlip = (id: string) => {
    setFlippedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const singleCard = cards.length === 1;

  return (
    <section
      id="teachers"
      dir={isRTL ? "rtl" : "ltr"}
      className="relative py-24 overflow-hidden bg-[var(--background-green)]"
    >
      <div className="absolute inset-x-0 top-0 gold-rule opacity-75" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 islamic-mesh-light opacity-60"
      />

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="text-center mb-14"
        >
          <div className="inline-flex items-center gap-2.5 text-[#9C7A27] dark:text-[#DFC260] text-xs font-bold uppercase mb-3">
            <span className="h-px w-8 bg-[#C9A84C]" />
            <GraduationCap className="w-4 h-4 text-[#C9A84C]" />
            <span className={textLangClass}>{copy.eyebrow}</span>
            <span className="h-px w-8 bg-[#C9A84C]" />
          </div>
          <h2
            className={`font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-[var(--text-primary)] mb-3 ${textLangClass}`}
          >
            {copy.heading}
          </h2>
          <p className={`text-sm text-[var(--text-muted)] ${textLangClass}`}>
            {copy.tapHint}
          </p>
        </motion.div>

        <div
          className={
            singleCard
              ? "max-w-md mx-auto"
              : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8"
          }
        >
          {cards.map((teacher, idx) => {
            const isFlipped = Boolean(flippedMap[teacher.id]);
            const initials = teacher.name
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0] || "")
              .join("")
              .toUpperCase();

            return (
              <motion.div
                key={teacher.id}
                initial={reducedMotion ? false : { opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.6,
                  delay: idx * 0.08,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="h-[460px]"
                style={{ perspective: 1300 }}
                onMouseEnter={() => {
                  if (!isTouch && !reducedMotion) {
                    setFlippedMap((prev) => ({ ...prev, [teacher.id]: true }));
                  }
                }}
                onMouseLeave={() => {
                  if (!isTouch && !reducedMotion) {
                    setFlippedMap((prev) => ({ ...prev, [teacher.id]: false }));
                  }
                }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  aria-pressed={isFlipped}
                  aria-label={`${teacher.name} — ${copy.tapHint}`}
                  onClick={() => toggleFlip(teacher.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggleFlip(teacher.id);
                    }
                  }}
                  className="relative w-full h-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A84C] rounded-3xl"
                  style={{ transformStyle: "preserve-3d" }}
                >
                  <motion.div
                    animate={{ rotateY: isFlipped ? 180 : 0 }}
                    transition={{
                      duration: reducedMotion ? 0.05 : 0.72,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="relative w-full h-full"
                    style={{ transformStyle: "preserve-3d" }}
                  >
                    {/* FRONT FACE */}
                    <div
                      className="absolute inset-0 rounded-3xl border border-[#C9A84C]/45 bg-gradient-to-b from-[#0D4D2F] via-[#082F1D] to-[#061A12] text-[#F7F4EB] overflow-hidden shadow-[0_24px_50px_-20px_rgba(6,26,18,0.6)] flex flex-col"
                      style={{ backfaceVisibility: "hidden" }}
                    >
                      <div className="relative h-64 w-full overflow-hidden bg-[#061A12]">
                        {teacher.photoUrl ? (
                          <Image
                            src={teacher.photoUrl}
                            alt={teacher.name}
                            fill
                            sizes="(max-width: 768px) 90vw, 380px"
                            className="object-cover object-top"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0D4D2F] to-[#061A12]">
                            <span className="font-display text-5xl font-bold text-[#F3E3AD]">
                              {initials || "A"}
                            </span>
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#061A12] via-[#061A12]/20 to-transparent" />
                      </div>

                      <div className="p-6 flex-1 flex flex-col justify-between">
                        <div>
                          <div
                            className={`text-xs font-semibold text-[#DFC260] mb-1.5 ${textLangClass}`}
                          >
                            {teacher.role}
                          </div>
                          <h3
                            className={`font-display text-2xl font-bold text-[#F7F4EB] mb-2 ${textLangClass}`}
                          >
                            {teacher.name}
                          </h3>
                          <p
                            className={`text-sm text-[#F7F4EB]/75 line-clamp-2 ${textLangClass}`}
                          >
                            {teacher.summary}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-[#C9A84C]/25 text-xs text-[#DFC260]">
                          <span className={textLangClass}>{copy.credentialsTitle}</span>
                          <RotateCw className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </div>

                    {/* BACK FACE */}
                    <div
                      className="absolute inset-0 rounded-3xl border border-[#C9A84C]/60 bg-gradient-to-br from-[#061A12] via-[#082F1D] to-[#0D4D2F] text-[#F7F4EB] p-7 shadow-[0_24px_50px_-20px_rgba(6,26,18,0.65)] flex flex-col justify-between"
                      style={{
                        backfaceVisibility: "hidden",
                        transform: "rotateY(180deg)",
                      }}
                    >
                      <div>
                        <div className="flex items-center gap-2.5 text-[#DFC260] mb-4">
                          <Award className="w-5 h-5 shrink-0" />
                          <span className={`text-xs font-bold uppercase ${textLangClass}`}>
                            {copy.credentialsTitle}
                          </span>
                        </div>

                        <h3
                          className={`font-display text-xl font-bold text-[#F3E3AD] mb-4 ${textLangClass}`}
                        >
                          {teacher.name}
                        </h3>

                        <ul className="space-y-3 overflow-y-auto max-h-[250px] pr-1">
                          {teacher.details.map((detail, i) => (
                            <li
                              key={i}
                              className={`flex items-start gap-2.5 text-sm text-[#F7F4EB]/90 leading-relaxed ${textLangClass}`}
                            >
                              <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[#C9A84C] shrink-0" />
                              <span>{detail}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-4 border-t border-[#C9A84C]/25 flex items-center justify-between gap-3">
                        <span
                          className={`text-xs text-[#F7F4EB]/70 inline-flex items-center gap-1.5 ${textLangClass}`}
                        >
                          <RotateCw className="w-3.5 h-3.5 text-[#C9A84C]" />
                          {copy.flipBack}
                        </span>

                        {teacher.href && (
                          <Link
                            href={teacher.href}
                            onClick={(e) => e.stopPropagation()}
                            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#C9A84C] to-[#DFC260] text-[#061A12] text-xs font-bold hover:brightness-105 transition ${textLangClass}`}
                          >
                            <span>{copy.readProfile}</span>
                            <ArrowRight
                              className={`w-3.5 h-3.5 ${isRTL ? "rotate-180" : ""}`}
                            />
                          </Link>
                        )}
                      </div>
                    </div>
                  </motion.div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
