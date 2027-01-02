"use client";

import { motion } from "framer-motion";
import {
  Award,
  BookOpen,
  CheckCircle,
  Globe,
  Shield,
  Star,
  Users,
} from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { TiltCard3D, useMotionCapabilities } from "@/features/motion";

const FEATURE_ICONS = [BookOpen, Users, Award, Globe, Shield, CheckCircle];

export function WhyChooseUsBook() {
  const { t, language, isRTL } = useTranslation();
  const { reducedMotion, isCompact } = useMotionCapabilities();

  const textLangClass = isRTL
    ? language === "ur"
      ? "urdu-text"
      : "arabic-text"
    : "";

  const items = [
    {
      title: t("whyChooseUs.completeSyllabus"),
      description:
        t("whyChooseUs.completeSyllabusDesc") ||
        "Complete structured curriculum from beginner to specialization level",
    },
    {
      title: t("whyChooseUs.scholarSupervision"),
      description:
        t("whyChooseUs.scholarSupervisionDesc") ||
        "Learn under qualified scholars with authentic sanad-based teaching",
    },
    {
      title: t("whyChooseUs.oneToOne"),
      description:
        t("whyChooseUs.oneToOneDesc") ||
        "Personal attention with one-to-one live classes and recorded lessons",
    },
    {
      title: t("whyChooseUs.progressTracking"),
      description:
        t("whyChooseUs.progressTrackingDesc") ||
        "Track your progress with structured curriculum and certificates",
    },
    {
      title: t("whyChooseUs.multilingual"),
      description:
        t("whyChooseUs.multilingualDesc") ||
        "Learn in English, Urdu, or Arabic with full RTL support",
    },
    {
      title: t("whyChooseUs.secure"),
      description:
        t("whyChooseUs.secureDesc") ||
        "Secure admission process with flexible payment plans",
    },
  ];

  const cleanTitle = (t("whyChooseUs.title") || "Why Choose Us").replace(
    /\*([^*]+)\*/g,
    "$1"
  );

  return (
    <section
      id="why-choose-us"
      dir={isRTL ? "rtl" : "ltr"}
      className="relative py-24 overflow-hidden bg-[var(--background-green)]"
    >
      <div className="absolute inset-x-0 top-0 gold-rule opacity-75" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 islamic-mesh-light opacity-70"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="text-center mb-16"
        >
          <div className="inline-flex items-center gap-2.5 text-[#9C7A27] dark:text-[#DFC260] text-xs font-bold uppercase mb-4">
            <span className="h-px w-8 bg-[#C9A84C]" />
            <Star className="w-3.5 h-3.5 text-[#C9A84C]" />
            <span className={textLangClass}>
              {t("common.whyChooseUs") || "Why Choose Us"}
            </span>
            <Star className="w-3.5 h-3.5 text-[#C9A84C]" />
            <span className="h-px w-8 bg-[#C9A84C]" />
          </div>

          <h2
            className={`font-display text-[var(--text-primary)] text-3xl sm:text-4xl lg:text-5xl font-bold mt-2 mb-5 leading-tight max-w-4xl mx-auto ${textLangClass}`}
          >
            {cleanTitle}
          </h2>

          <p
            className={`text-[var(--text-secondary)] text-base md:text-lg max-w-2xl mx-auto leading-relaxed ${textLangClass}`}
          >
            {t("whyChooseUs.subtitle")}
          </p>

          <div className="gold-rule max-w-xs mx-auto mt-7" />
        </motion.div>

        {/* Book-Page Unfold Grid + Hover Tilt */}
        <div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7"
          style={{ perspective: isCompact ? 900 : 1400 }}
        >
          {items.map((item, index) => {
            const IconComponent = FEATURE_ICONS[index];
            const closedAngle = isRTL ? 72 : -72;

            return (
              <motion.div
                key={item.title}
                initial={
                  reducedMotion
                    ? { opacity: 1 }
                    : {
                        opacity: 0,
                        rotateY: isCompact ? closedAngle * 0.45 : closedAngle,
                        scale: 0.95,
                      }
                }
                whileInView={{ opacity: 1, rotateY: 0, scale: 1 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: reducedMotion ? 0.1 : 0.72,
                  delay: reducedMotion ? 0 : index * 0.08,
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{
                  transformOrigin: isRTL ? "right center" : "left center",
                  transformStyle: "preserve-3d",
                }}
                className="h-full"
              >
                <TiltCard3D maxTilt={isCompact ? 0 : 7} className="h-full rounded-2xl">
                  <div className="group relative h-full glass-panel cinematic-sheen p-7 sm:p-8 rounded-2xl border border-[#C9A84C]/30 hover:border-[#C9A84C]/75 transition-colors duration-300 overflow-hidden">
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-y-4 ${
                        isRTL ? "right-0" : "left-0"
                      } w-px bg-gradient-to-b from-transparent via-[#C9A84C]/60 to-transparent`}
                    />

                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 left-6 right-6 h-px bg-gradient-to-r from-transparent via-[#C9A84C]/45 to-transparent"
                    />

                    <div className="flex items-center justify-between mb-6">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#146941] via-[#0D4D2F] to-[#061A12] border border-[#C9A84C]/45 flex items-center justify-center shadow-[0_12px_24px_-8px_rgba(6,26,18,0.45)]">
                        <IconComponent className="w-6 h-6 text-[#F3E3AD] group-hover:scale-110 transition-transform duration-300" />
                      </div>
                      <span className="font-display text-2xl font-bold text-[#C9A84C]/45 tabular-nums">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                    </div>

                    <h3
                      className={`font-display text-[var(--text-primary)] font-bold text-xl sm:text-2xl mb-3 leading-snug group-hover:text-[#0D4D2F] dark:group-hover:text-[#F3E3AD] transition-colors ${textLangClass}`}
                    >
                      {item.title}
                    </h3>
                    <p
                      className={`text-[var(--text-muted)] text-sm leading-relaxed ${textLangClass}`}
                    >
                      {item.description}
                    </p>
                  </div>
                </TiltCard3D>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
