"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { motion, useInView } from "framer-motion";
import { ArrowRight, ChevronDown, Pause, Play, Sparkles } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { useHeroVideoEligibility, useMotionCapabilities } from "@/features/motion";
import { HeroVideoBackground } from "./HeroVideoBackground";

const VIDEO_CTRL_COPY = {
  en: { pause: "Pause video", play: "Play video", scroll: "Scroll to explore" },
  ar: { pause: "إيقاف الفيديو", play: "تشغيل الفيديو", scroll: "تصفّح للأسفل" },
  ur: { pause: "ویڈیو روکیں", play: "ویڈیو چلائیں", scroll: "نیچے اسکرول کریں" },
} as const;

export function HeroSection() {
  const { t, language, isRTL } = useTranslation();
  const { reducedMotion, isCompact } = useMotionCapabilities();
  const { shouldLoadVideo } = useHeroVideoEligibility();
  const [videoPaused, setVideoPaused] = useState(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const inView = useInView(sectionRef, { amount: 0.1 });

  const copy = VIDEO_CTRL_COPY[language] || VIDEO_CTRL_COPY.en;
  const textLangClass = isRTL
    ? language === "ur"
      ? "urdu-text"
      : "arabic-text"
    : "";

  return (
    <section
      ref={sectionRef}
      dir={isRTL ? "rtl" : "ltr"}
      className="relative min-h-[100svh] flex items-center justify-center overflow-hidden pt-28 pb-20 sm:pt-32 sm:pb-24 bg-[#061A12] text-[#F7F4EB]"
    >
      <HeroVideoBackground paused={videoPaused} inView={inView} />

      {/* Subtle Decorative Arch Halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 top-20 bottom-6 mx-auto max-w-5xl rounded-t-[16rem] sm:rounded-t-[24rem] border-t border-x border-[#C9A84C]/20"
      />

      {/* Center Stage: Bismillah & Heading Rising from Z-Depth */}
      <div
        className="relative z-10 w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center"
        style={{ perspective: isCompact ? 800 : 1200 }}
      >
        <motion.div
          initial={
            reducedMotion
              ? { opacity: 1 }
              : { opacity: 0, z: isCompact ? -60 : -140, y: 26, scale: 0.94 }
          }
          animate={{ opacity: 1, z: 0, y: 0, scale: 1 }}
          transition={{ duration: reducedMotion ? 0 : 0.9, ease: [0.16, 1, 0.3, 1] }}
          style={{ transformStyle: "preserve-3d" }}
          className="space-y-6 sm:space-y-7"
        >
          {/* Bismillah rising from depth */}
          <motion.p
            initial={
              reducedMotion
                ? { opacity: 1 }
                : { opacity: 0, z: -90, y: 18 }
            }
            animate={{ opacity: 1, z: 0, y: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.85, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            dir="rtl"
            className="arabic-text text-2xl sm:text-3xl md:text-4xl font-semibold text-[#F3E3AD] drop-shadow-[0_6px_22px_rgba(201,168,76,0.45)]"
            suppressHydrationWarning
          >
            {t("hero.bismillah") || "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ"}
          </motion.p>

          <div className="flex items-center justify-center gap-3">
            <span className="h-px w-10 sm:w-16 bg-gradient-to-r from-transparent to-[#DFC260]" />
            <span className={`text-[#DFC260] text-xs sm:text-sm font-semibold ${textLangClass}`}>
              {t("nav.brandName") || "Al-Itqan Institute"}
            </span>
            <span className="h-px w-10 sm:w-16 bg-gradient-to-l from-transparent to-[#DFC260]" />
          </div>

          <h1
            className={`font-display text-4xl sm:text-5xl md:text-6xl lg:text-[68px] font-bold leading-[1.08] text-white ${textLangClass}`}
            style={{ textShadow: "0 10px 32px rgba(4, 18, 12, 0.65)" }}
            suppressHydrationWarning
          >
            {t("hero.title")}
          </h1>

          <p
            className={`font-display text-xl sm:text-2xl md:text-[26px] text-[#F3E3AD] font-semibold leading-snug max-w-2xl mx-auto ${textLangClass}`}
            style={{ textShadow: "0 4px 18px rgba(4, 18, 12, 0.5)" }}
            suppressHydrationWarning
          >
            {t("hero.subtitle")}
          </p>

          <p
            className={`font-body text-base sm:text-lg text-[#F7F4EB]/85 max-w-2xl mx-auto leading-relaxed ${textLangClass}`}
            suppressHydrationWarning
          >
            {t("hero.description")}
          </p>

          {/* Focused CTAs */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              href="/courses"
              className={`group cinematic-sheen bg-gradient-to-r from-[#DFC260] via-[#C9A84C] to-[#A67E22] text-[#061A12] px-8 py-3.5 rounded-xl font-bold text-base border border-[#F3E3AD]/60 shadow-[0_14px_30px_-10px_rgba(201,168,76,0.6)] hover:-translate-y-0.5 transition-all inline-flex items-center gap-2.5 ${textLangClass}`}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{t("hero.exploreCourses")}</span>
              <ArrowRight
                className={`w-4 h-4 shrink-0 transition-transform ${
                  isRTL
                    ? "group-hover:-translate-x-1 rotate-180"
                    : "group-hover:translate-x-1"
                }`}
              />
            </Link>

            <Link
              href="/admission"
              className={`bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-[#C9A84C]/50 hover:border-[#F3E3AD] px-8 py-3.5 rounded-xl font-semibold text-base transition-all hover:-translate-y-0.5 inline-flex items-center gap-2.5 shadow-lg ${textLangClass}`}
            >
              <span>{t("hero.applyNow")}</span>
            </Link>
          </div>
        </motion.div>
      </div>

      {/* Scroll Cue */}
      <a
        href="#notices"
        aria-label={copy.scroll}
        className="absolute bottom-7 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1 text-[#F3E3AD]/80 hover:text-[#F3E3AD] transition-colors"
      >
        <motion.span
          animate={inView && !reducedMotion ? { y: [0, 6, 0] } : { y: 0 }}
          transition={
            inView && !reducedMotion
              ? { duration: 2.2, repeat: Infinity, ease: "easeInOut" }
              : undefined
          }
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C9A84C]/45 bg-[#061A12]/60 backdrop-blur-md"
        >
          <ChevronDown className="w-4 h-4" />
        </motion.span>
      </a>

      {/* Accessible Video Pause / Play Control */}
      {shouldLoadVideo && !reducedMotion && (
        <button
          type="button"
          onClick={() => setVideoPaused((p) => !p)}
          aria-pressed={videoPaused}
          aria-label={videoPaused ? copy.play : copy.pause}
          className={`absolute bottom-7 ${
            isRTL ? "left-5 sm:left-8" : "right-5 sm:right-8"
          } z-20 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#C9A84C]/45 bg-[#061A12]/70 backdrop-blur-md text-xs font-semibold text-[#F3E3AD] hover:border-[#DFC260] hover:bg-[#0D4D2F]/80 transition ${textLangClass}`}
        >
          {videoPaused ? (
            <>
              <Play className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{copy.play}</span>
            </>
          ) : (
            <>
              <Pause className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{copy.pause}</span>
            </>
          )}
        </button>
      )}

      <div className="absolute inset-x-0 bottom-0 gold-rule opacity-90" />
    </section>
  );
}
