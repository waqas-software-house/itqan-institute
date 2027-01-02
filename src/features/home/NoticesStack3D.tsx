"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useInView,
  type PanInfo,
} from "framer-motion";
import {
  Bell,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { useMotionCapabilities } from "@/features/motion";
import type { PublicNotice } from "@/app/api/public/homepage/route";

interface NoticesStack3DProps {
  liveNotices: PublicNotice[];
}

interface NoticeItem {
  id: string;
  title: string;
  badge?: string;
  body: string;
  dateLine?: string;
  subDateLine?: string;
  ctaLabel?: string;
  ctaHref?: string;
}

const UI_COPY = {
  en: {
    eyebrow: "Latest Announcements",
    heading: "Notices & Updates",
    hint: "Tap the button or use arrows to lift the front notice away",
    prev: "Previous notice",
    next: "Next notice",
    lift: "Next Notice",
  },
  ar: {
    eyebrow: "أحدث الإعلانات",
    heading: "الإشعارات والتحديثات",
    hint: "اضغط على الزر أو استخدم الأسهم لاستعراض الإشعارات",
    prev: "الإشعار السابق",
    next: "الإشعار التالي",
    lift: "الإشعار التالي",
  },
  ur: {
    eyebrow: "تازہ ترین اعلانات",
    heading: "اطلاعات اور اپ ڈیٹس",
    hint: "اگلی اطلاع دیکھنے کے لیے بٹن دبائیں یا تیر استعمال کریں",
    prev: "پچھلی اطلاع",
    next: "اگلی اطلاع",
    lift: "اگلی اطلاع",
  },
} as const;

export function NoticesStack3D({ liveNotices }: NoticesStack3DProps) {
  const { t, language, isRTL } = useTranslation();
  const { reducedMotion, isCompact } = useMotionCapabilities();
  const copy = UI_COPY[language] || UI_COPY.en;

  const sectionRef = useRef<HTMLElement | null>(null);
  const inView = useInView(sectionRef, { amount: 0.15 });
  const [activeIndex, setActiveIndex] = useState(0);

  const items = useMemo<NoticeItem[]>(() => {
    const admissionNotice: NoticeItem = {
      id: "admission-notice",
      title: t("notification.title") || "Admission Notice",
      badge: t("notification.limitedSeats") || "Limited seats",
      body: [t("notification.line2"), t("notification.line3")]
        .filter(Boolean)
        .join(" "),
      dateLine: `${t("notification.classStart") || "Regular Classes Start"}: ${
        t("notification.hijriDate") || "1 Shawwal 1448 AH"
      }`,
      subDateLine: t("notification.gregorianDate") || undefined,
      ctaLabel: t("notification.cta") || "Register Now",
      ctaHref: "/admission",
    };

    const mappedLive: NoticeItem[] = liveNotices.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      dateLine: n.date
        ? new Date(n.date).toLocaleDateString(
            language === "ar" ? "ar-SA" : language === "ur" ? "ur-PK" : "en-US",
            { year: "numeric", month: "long", day: "numeric" }
          )
        : undefined,
      ctaLabel: n.ctaLabel || undefined,
      ctaHref: n.ctaHref || undefined,
    }));

    return [...mappedLive, admissionNotice].filter((n) => Boolean(n.title && n.body));
  }, [liveNotices, language, t]);

  if (items.length === 0) return null;

  const count = items.length;
  const safeIndex = activeIndex % count;
  const hasMultiple = count > 1;

  const goNext = () => {
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev + 1) % count);
  };

  const goPrev = () => {
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev - 1 + count) % count);
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (!hasMultiple) return;
    if (info.offset.y < -55 || info.offset.x < -70 || info.offset.x > 70) {
      goNext();
    }
  };

  const visibleDepth = Math.min(count, 3);
  const orderedStack = Array.from({ length: visibleDepth }, (_, depth) => ({
    item: items[(safeIndex + depth) % count],
    depth,
  }));

  const textLangClass = isRTL
    ? language === "ur"
      ? "urdu-text"
      : "arabic-text"
    : "";

  return (
    <section
      ref={sectionRef}
      id="notices"
      dir={isRTL ? "rtl" : "ltr"}
      className="relative py-20 sm:py-24 overflow-hidden bg-[#061A12] text-[#F7F4EB]"
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C9A84C]/60 to-transparent" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 islamic-mesh-dark opacity-40"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[340px] rounded-full bg-[#C9A84C]/10 blur-3xl"
      />

      <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center gap-2.5 text-[#DFC260] text-xs font-semibold uppercase mb-3">
            <span className="h-px w-8 bg-[#C9A84C]/70" />
            <Bell className="w-3.5 h-3.5" />
            <span className={textLangClass}>{copy.eyebrow}</span>
            <span className="h-px w-8 bg-[#C9A84C]/70" />
          </div>
          <h2
            className={`font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-[#F7F4EB] ${textLangClass}`}
          >
            {copy.heading}
          </h2>
          {hasMultiple && (
            <p className={`mt-2.5 text-sm text-[#F7F4EB]/70 ${textLangClass}`}>
              {copy.hint}
            </p>
          )}
        </motion.div>

        {/* Floating 3D Card Stack (No Revolving) */}
        <div
          className="relative mx-auto max-w-2xl"
          style={{ perspective: isCompact ? 800 : 1200 }}
        >
          <div className="relative min-h-[290px] sm:min-h-[260px]">
            <AnimatePresence initial={false} mode="popLayout">
              {[...orderedStack].reverse().map(({ item, depth }) => {
                const isFront = depth === 0;
                const yOffset = depth * (isCompact ? 12 : 16);
                const zOffset = -depth * (isCompact ? 28 : 48);
                const scaleVal = 1 - depth * 0.045;
                const opacityVal = depth === 0 ? 1 : depth === 1 ? 0.75 : 0.45;

                return (
                  <motion.div
                    key={item.id}
                    layout={!reducedMotion}
                    drag={isFront && hasMultiple && !reducedMotion ? "y" : false}
                    dragConstraints={{ top: 0, bottom: 0 }}
                    dragElastic={0.28}
                    onDragEnd={isFront ? handleDragEnd : undefined}
                    initial={
                      reducedMotion
                        ? { opacity: opacityVal }
                        : {
                            opacity: 0,
                            y: yOffset + 34,
                            scale: scaleVal - 0.05,
                            rotateX: -10,
                          }
                    }
                    animate={{
                      opacity: opacityVal,
                      y: yOffset,
                      scale: scaleVal,
                      rotateX: 0,
                      z: reducedMotion ? 0 : zOffset,
                    }}
                    exit={
                      reducedMotion
                        ? { opacity: 0 }
                        : {
                            opacity: 0,
                            y: -96,
                            rotateX: 16,
                            scale: 0.9,
                            z: 40,
                          }
                    }
                    transition={{
                      duration: reducedMotion ? 0.15 : 0.55,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{
                      zIndex: visibleDepth - depth,
                      transformStyle: "preserve-3d",
                    }}
                    className={`${
                      isFront ? "relative" : "absolute inset-0 pointer-events-none"
                    } rounded-3xl border ${
                      isFront
                        ? "border-[#C9A84C]/60 bg-gradient-to-br from-[#0D4D2F]/90 via-[#082F1D]/95 to-[#061A12]/95 shadow-[0_28px_60px_-20px_rgba(0,0,0,0.65)]"
                        : "border-[#C9A84C]/25 bg-[#082F1D]/85"
                    } backdrop-blur-xl p-6 sm:p-8`}
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-[#DFC260]/60 to-transparent"
                    />

                    <motion.div
                      animate={
                        isFront && inView && !reducedMotion && !isCompact
                          ? { y: [0, -3, 0] }
                          : { y: 0 }
                      }
                      transition={
                        isFront && inView && !reducedMotion && !isCompact
                          ? { duration: 4.5, repeat: Infinity, ease: "easeInOut" }
                          : undefined
                      }
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                        <div className="inline-flex items-center gap-2.5">
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C9A84C]/20 border border-[#C9A84C]/40 text-[#DFC260]">
                            <Sparkles className="w-4 h-4" />
                          </span>
                          <h3
                            className={`font-display text-xl sm:text-2xl font-bold text-[#F3E3AD] ${textLangClass}`}
                          >
                            {item.title}
                          </h3>
                        </div>

                        {item.badge && (
                          <span
                            className={`px-3 py-1 rounded-md border border-[#C9A84C]/50 bg-[#C9A84C]/15 text-[#F3E3AD] text-xs font-semibold ${textLangClass}`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>

                      <p
                        className={`text-[#F7F4EB]/90 text-sm sm:text-base leading-relaxed mb-5 ${textLangClass}`}
                      >
                        {item.body}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#C9A84C]/20">
                        {item.dateLine ? (
                          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#DFC260]">
                            <Calendar className="w-4 h-4 mt-0.5 shrink-0" />
                            <div>
                              <div className={`font-semibold ${textLangClass}`}>
                                {item.dateLine}
                              </div>
                              {item.subDateLine && (
                                <div className="text-[#F7F4EB]/70 text-xs mt-0.5">
                                  {item.subDateLine}
                                </div>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span />
                        )}

                        <div className="flex items-center gap-2.5">
                          {item.ctaHref && item.ctaLabel && (
                            <Link
                              href={item.ctaHref}
                              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C9A84C] to-[#DFC260] text-[#061A12] text-sm font-bold hover:brightness-105 transition ${textLangClass}`}
                            >
                              <span>{item.ctaLabel}</span>
                              <ArrowRight
                                className={`w-4 h-4 ${isRTL ? "rotate-180" : ""}`}
                              />
                            </Link>
                          )}

                          {isFront && hasMultiple && (
                            <button
                              type="button"
                              onClick={goNext}
                              className={`inline-flex items-center gap-1 px-3.5 py-2.5 rounded-xl border border-[#C9A84C]/40 bg-[#061A12]/60 text-[#F3E3AD] text-xs font-semibold hover:border-[#DFC260] transition ${textLangClass}`}
                            >
                              {copy.lift}
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>

          {hasMultiple && (
            <div className="mt-10 flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={isRTL ? goNext : goPrev}
                aria-label={copy.prev}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C9A84C]/40 bg-[#082F1D]/80 text-[#F3E3AD] hover:border-[#DFC260] hover:bg-[#0D4D2F] transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="text-xs font-semibold text-[#F3E3AD]/80 tabular-nums">
                {safeIndex + 1} / {count}
              </span>

              <button
                type="button"
                onClick={isRTL ? goPrev : goNext}
                aria-label={copy.next}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C9A84C]/40 bg-[#082F1D]/80 text-[#F3E3AD] hover:border-[#DFC260] hover:bg-[#0D4D2F] transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#C9A84C]/40 to-transparent" />
    </section>
  );
}
