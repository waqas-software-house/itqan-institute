"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { BookOpen, ClipboardCheck, Compass, GraduationCap } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { useMotionCapabilities } from "@/features/motion";

const STEP_COPY = {
  en: {
    eyebrow: "Your Path To Knowledge",
    heading: "Steps to Join",
    subtitle:
      "A clear, guided admission process from choosing your course to beginning live classes.",
    steps: [
      {
        title: "Choose Your Course",
        desc: "Explore our structured syllabus across Quran, Arabic, Fiqh, Sarf & Nahw, and Hadith.",
      },
      {
        title: "Submit Admission Form",
        desc: "Share your preferred language, schedule, and learning goals through our online form.",
      },
      {
        title: "Scholarly Review",
        desc: "Our academic team reviews your application and confirms your placement and timing.",
      },
      {
        title: "Begin Live Classes",
        desc: "Access your dashboard, join live scholar-led lessons, and track steady progress.",
      },
    ],
  },
  ar: {
    eyebrow: "طريقك إلى العلم",
    heading: "خطوات الالتحاق",
    subtitle:
      "عملية قبول واضحة وميسّرة من اختيار الدورة حتى بدء الدروس المباشرة.",
    steps: [
      {
        title: "اختر دورتك",
        desc: "تصفّح منهجنا المنظم في القرآن الكريم، اللغة العربية، الفقه، الصرف والنحو، والحديث.",
      },
      {
        title: "قدّم طلب القبول",
        desc: "أدخل لغتك المفضلة وأوقاتك المناسبة وأهدافك التعليمية عبر نموذج التسجيل الإلكتروني.",
      },
      {
        title: "المراجعة الأكاديمية",
        desc: "يراجع فريقنا العلمي طلبك لتأكيد المستوى والمواعيد المناسبة لك.",
      },
      {
        title: "ابدأ الدروس المباشرة",
        desc: "ادخل إلى لوحة الطالب وابدأ دروسك المباشرة بإشراف العلماء وتابع تقدمك.",
      },
    ],
  },
  ur: {
    eyebrow: "علم کا سفر",
    heading: "داخلے کے مراحل",
    subtitle:
      "کورس کے انتخاب سے لے کر لائیو کلاسز کے آغاز تک ایک واضح اور آسان طریقہ کار۔",
    steps: [
      {
        title: "اپنا کورس منتخب کریں",
        desc: "قرآن، عربی زبان، فقہ، صرف و نحو اور حدیث کے منظم نصاب کا جائزہ لیں۔",
      },
      {
        title: "داخلہ فارم جمع کروائیں",
        desc: "آن لائن فارم کے ذریعے اپنی پسندیدہ زبان، وقت اور تعلیمی اہداف درج کریں۔",
      },
      {
        title: "علمی جائزہ",
        desc: "ہماری تعلیمی ٹیم آپ کی درخواست کا جائزہ لے کر آپ کی سطح اور وقت کی تصدیق کرتی ہے۔",
      },
      {
        title: "لائیو کلاسز کا آغاز",
        desc: "اپنے ڈیش بورڈ تک رسائی حاصل کریں، اساتذہ کے ساتھ لائیو اسباق پڑھیں اور ترقی دیکھیں۔",
      },
    ],
  },
} as const;

const STEP_ICONS = [BookOpen, ClipboardCheck, Compass, GraduationCap];

export function StepsGoldPath() {
  const { language, isRTL } = useTranslation();
  const { reducedMotion } = useMotionCapabilities();
  const copy = STEP_COPY[language] || STEP_COPY.en;

  const sectionRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start 80%", "end 45%"],
  });

  const pathLength = useTransform(scrollYProgress, [0, 0.85], [0, 1]);

  const textLangClass = isRTL
    ? language === "ur"
      ? "urdu-text"
      : "arabic-text"
    : "";

  return (
    <section
      ref={sectionRef}
      id="steps"
      dir={isRTL ? "rtl" : "ltr"}
      className="relative py-24 overflow-hidden bg-[var(--background)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 islamic-mesh-light opacity-50"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="text-center mb-16"
        >
          <div className="inline-flex items-center gap-2.5 text-[#9C7A27] dark:text-[#DFC260] text-xs font-bold uppercase mb-3">
            <span className="h-px w-8 bg-[#C9A84C]" />
            <span className={textLangClass}>{copy.eyebrow}</span>
            <span className="h-px w-8 bg-[#C9A84C]" />
          </div>
          <h2
            className={`font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-[var(--text-primary)] mb-4 ${textLangClass}`}
          >
            {copy.heading}
          </h2>
          <p
            className={`max-w-2xl mx-auto text-[var(--text-secondary)] text-base sm:text-lg ${textLangClass}`}
          >
            {copy.subtitle}
          </p>
        </motion.div>

        <div className="relative">
          {/* Desktop Curved Gold SVG Path */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
            className={`hidden lg:block absolute top-11 left-0 right-0 w-full h-24 pointer-events-none ${
              isRTL ? "-scale-x-100" : ""
            }`}
          >
            <path
              d="M 60 65 C 240 5, 360 115, 600 60 C 840 5, 960 115, 1140 60"
              fill="none"
              stroke="rgba(201,168,76,0.22)"
              strokeWidth="2.5"
              strokeDasharray="6 6"
            />
            <motion.path
              d="M 60 65 C 240 5, 360 115, 600 60 C 840 5, 960 115, 1140 60"
              fill="none"
              stroke="url(#goldPathGrad)"
              strokeWidth="3.5"
              strokeLinecap="round"
              style={reducedMotion ? undefined : { pathLength }}
            />
            <defs>
              <linearGradient id="goldPathGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#9C7A27" />
                <stop offset="50%" stopColor="#DFC260" />
                <stop offset="100%" stopColor="#F3E3AD" />
              </linearGradient>
            </defs>
          </svg>

          {/* Mobile/Tablet Vertical Gold Stem */}
          <div
            aria-hidden="true"
            className={`lg:hidden absolute top-4 bottom-4 ${
              isRTL ? "right-6" : "left-6"
            } w-0.5 bg-[#C9A84C]/25 overflow-hidden`}
          >
            <motion.div
              className="w-full h-full bg-gradient-to-b from-[#9C7A27] via-[#DFC260] to-[#F3E3AD] origin-top"
              style={reducedMotion ? undefined : { scaleY: pathLength }}
            />
          </div>

          <div className="relative grid grid-cols-1 lg:grid-cols-4 gap-8 lg:gap-6">
            {copy.steps.map((step, idx) => {
              const Icon = STEP_ICONS[idx];
              return (
                <motion.div
                  key={step.title}
                  initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 42 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{
                    duration: reducedMotion ? 0 : 0.65,
                    delay: reducedMotion ? 0 : idx * 0.14,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className={`relative flex lg:flex-col items-start lg:items-center gap-5 lg:gap-0 ${
                    isRTL ? "pr-14 lg:pr-0" : "pl-14 lg:pl-0"
                  }`}
                >
                  <div
                    className={`absolute lg:relative top-2 lg:top-0 ${
                      isRTL ? "right-0 lg:right-auto" : "left-0 lg:left-auto"
                    } lg:mb-7 flex h-12 w-12 lg:h-16 lg:w-16 shrink-0 items-center justify-center rounded-full border-2 border-[#C9A84C] bg-gradient-to-br from-[#0D4D2F] to-[#061A12] text-[#F3E3AD] shadow-[0_12px_28px_-10px_rgba(13,77,47,0.65)] z-10`}
                  >
                    <Icon className="w-5 h-5 lg:w-6 lg:h-6" />
                    <span className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#C9A84C] text-[#061A12] text-xs font-bold tabular-nums shadow">
                      {idx + 1}
                    </span>
                  </div>

                  <div className="w-full lg:text-center glass-panel rounded-2xl border border-[#C9A84C]/30 p-6 h-full">
                    <h3
                      className={`font-display text-xl font-bold text-[var(--text-primary)] mb-2.5 ${textLangClass}`}
                    >
                      {step.title}
                    </h3>
                    <p
                      className={`text-sm text-[var(--text-muted)] leading-relaxed ${textLangClass}`}
                    >
                      {step.desc}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
