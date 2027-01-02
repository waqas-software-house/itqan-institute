"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { motion, useInView } from "framer-motion";
import { ArrowRight, DoorOpen } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { useMotionCapabilities } from "@/features/motion";

const BANNER_COPY = {
  en: {
    eyebrow: "Doors Are Open",
    heading: "Begin Your Sacred Learning Journey",
    subtitle:
      "Reserve your seat for live classes guided by qualified scholars in English, Arabic, and Urdu.",
    cta: "Apply for Admission",
    secondary: "Explore Courses",
    replay: "Replay Doors",
    open: "Open Doors",
  },
  ar: {
    eyebrow: "أبواب القبول مفتوحة",
    heading: "ابدأ رحلتك في طلب العلم الشرعي",
    subtitle:
      "احجز مقعدك في الدروس المباشرة بإشراف العلماء باللغة العربية والإنجليزية والأردية.",
    cta: "تقدّم للقبول الآن",
    secondary: "تصفّح الدورات",
    replay: "إعادة فتح الأبواب",
    open: "افتح الأبواب",
  },
  ur: {
    eyebrow: "داخلے کے دروازے کھلے ہیں",
    heading: "اپنے دینی و علمی سفر کا آغاز کریں",
    subtitle:
      "مستند علماء کی زیر نگرانی اردو، عربی اور انگریزی میں لائیو کلاسز کے لیے اپنی نشست محفوظ کریں۔",
    cta: "داخلہ فارم پُر کریں",
    secondary: "کورسز دیکھیں",
    replay: "دروازے دوبارہ کھولیں",
    open: "دروازے کھولیں",
  },
} as const;

export function ArchedDoorsBanner() {
  const { language, isRTL } = useTranslation();
  const { reducedMotion, isCompact } = useMotionCapabilities();
  const copy = BANNER_COPY[language] || BANNER_COPY.en;

  const sectionRef = useRef<HTMLElement | null>(null);
  const inView = useInView(sectionRef, { once: true, amount: 0.35 });
  const [manualState, setManualState] = useState<"auto" | "closed" | "open">("auto");

  const doorsOpen =
    reducedMotion ||
    manualState === "open" ||
    (manualState === "auto" && inView);

  const swingAngle = isCompact ? 68 : 82;

  const textLangClass = isRTL
    ? language === "ur"
      ? "urdu-text"
      : "arabic-text"
    : "";

  const handleToggle = () => {
    if (doorsOpen) {
      setManualState("closed");
      window.setTimeout(() => setManualState("open"), 450);
    } else {
      setManualState("open");
    }
  };

  return (
    <section
      ref={sectionRef}
      id="apply-banner"
      dir={isRTL ? "rtl" : "ltr"}
      className="relative py-24 sm:py-28 overflow-hidden bg-[var(--background)] text-[var(--text-primary)] transition-colors duration-300"
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--gold)]/60 to-transparent" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 islamic-mesh-light dark:islamic-mesh-dark opacity-45"
      />

      <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div
          className="relative mx-auto max-w-3xl rounded-t-[10rem] sm:rounded-t-[14rem] rounded-b-3xl border-2 border-[#C9A84C]/60 bg-[#061A12] overflow-hidden shadow-[0_40px_80px_-24px_rgba(0,0,0,0.8)] min-h-[410px] sm:min-h-[440px] flex items-center justify-center"
          style={{ perspective: isCompact ? 900 : 1500 }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(223,194,96,0.25)_0%,rgba(13,77,47,0.45)_48%,rgba(6,26,18,0.95)_85%)]"
          />

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, scale: 0.94 }}
            animate={
              doorsOpen
                ? { opacity: 1, scale: 1 }
                : { opacity: 0.15, scale: 0.94 }
            }
            transition={{
              duration: reducedMotion ? 0 : 0.75,
              delay: reducedMotion || !doorsOpen ? 0 : 0.25,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="relative z-10 text-center px-7 py-16 sm:px-14"
          >
            <div className="inline-flex items-center gap-2 text-[#DFC260] text-xs font-bold uppercase mb-4">
              <span className="h-px w-7 bg-[#C9A84C]" />
              <span className={textLangClass}>{copy.eyebrow}</span>
              <span className="h-px w-7 bg-[#C9A84C]" />
            </div>

            <h2
              className={`font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-[#F3E3AD] leading-tight mb-5 ${textLangClass}`}
            >
              {copy.heading}
            </h2>

            <p
              className={`text-sm sm:text-base text-[#F7F4EB]/85 max-w-xl mx-auto leading-relaxed mb-8 ${textLangClass}`}
            >
              {copy.subtitle}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/admission"
                className={`inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-gradient-to-r from-[#C9A84C] via-[#DFC260] to-[#C9A84C] text-[#061A12] font-bold text-sm sm:text-base shadow-[0_14px_30px_-10px_rgba(201,168,76,0.65)] hover:brightness-105 transition ${textLangClass}`}
              >
                <span>{copy.cta}</span>
                <ArrowRight className={`w-4 h-4 ${isRTL ? "rotate-180" : ""}`} />
              </Link>

              <Link
                href="/courses"
                className={`inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-[#C9A84C]/50 bg-[#061A12]/60 text-[#F3E3AD] font-semibold text-sm sm:text-base hover:bg-[#0D4D2F]/60 transition ${textLangClass}`}
              >
                {copy.secondary}
              </Link>
            </div>
          </motion.div>

          {!reducedMotion && (
            <motion.div
              aria-hidden="true"
              initial={{ rotateY: 0 }}
              animate={{ rotateY: doorsOpen ? -swingAngle : 0 }}
              transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
              style={{
                transformOrigin: "left center",
                transformStyle: "preserve-3d",
              }}
              className="pointer-events-none absolute inset-y-0 left-0 w-1/2 z-20 bg-gradient-to-r from-[#061A12] via-[#0D4D2F] to-[#082F1D] border-r border-[#C9A84C]/70 flex items-center justify-end pr-4 sm:pr-6 shadow-2xl"
            >
              <div className="absolute inset-3 sm:inset-5 rounded-tl-[8rem] border border-[#C9A84C]/35" />
              <div className="absolute inset-0 islamic-mesh-dark opacity-35" />
              <div className="relative h-12 w-3 rounded-full bg-gradient-to-b from-[#F3E3AD] via-[#C9A84C] to-[#9C7A27] shadow-lg" />
            </motion.div>
          )}

          {!reducedMotion && (
            <motion.div
              aria-hidden="true"
              initial={{ rotateY: 0 }}
              animate={{ rotateY: doorsOpen ? swingAngle : 0 }}
              transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
              style={{
                transformOrigin: "right center",
                transformStyle: "preserve-3d",
              }}
              className="pointer-events-none absolute inset-y-0 right-0 w-1/2 z-20 bg-gradient-to-l from-[#061A12] via-[#0D4D2F] to-[#082F1D] border-l border-[#C9A84C]/70 flex items-center justify-start pl-4 sm:pl-6 shadow-2xl"
            >
              <div className="absolute inset-3 sm:inset-5 rounded-tr-[8rem] border border-[#C9A84C]/35" />
              <div className="absolute inset-0 islamic-mesh-dark opacity-35" />
              <div className="relative h-12 w-3 rounded-full bg-gradient-to-b from-[#F3E3AD] via-[#C9A84C] to-[#9C7A27] shadow-lg" />
            </motion.div>
          )}
        </div>

        {!reducedMotion && (
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={handleToggle}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border)] bg-[var(--background-card)] text-xs font-semibold text-[var(--gold-text)] hover:border-[var(--gold)] transition ${textLangClass}`}
            >
              <DoorOpen className="w-3.5 h-3.5 text-[var(--gold)]" />
              <span>{doorsOpen ? copy.replay : copy.open}</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
