"use client";

import { useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, useInView, useScroll, useTransform } from "framer-motion";
import {
  Mail, Phone, MapPin, Facebook, Youtube, Instagram, MessageCircle,
  ExternalLink, Heart, ArrowUpRight
} from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { useMotionCapabilities } from "@/features/motion";

export function Footer() {
  const { t, isRTL } = useTranslation();
  const { reducedMotion } = useMotionCapabilities();
  const footerRef = useRef<HTMLElement | null>(null);
  const inView = useInView(footerRef, { amount: 0.1 });
  const { scrollYProgress } = useScroll({
    target: footerRef,
    offset: ["start end", "end end"],
  });
  const patternY = useTransform(scrollYProgress, [0, 1], [-28, 18]);

  const quickLinks = [
    { href: "/", label: t("nav.home"), icon: ArrowUpRight },
    { href: "/about", label: t("nav.about"), icon: ArrowUpRight },
    { href: "/courses", label: t("nav.courses"), icon: ArrowUpRight },
    { href: "/admission", label: t("nav.admission"), icon: ArrowUpRight },
    { href: "/contact", label: t("nav.contact"), icon: ArrowUpRight }
  ];

  const programs = [
    { key: "nooraniQaida" },
    { key: "quranNazraTajweed" },
    { key: "hifzQuran" },
    { key: "tarjumaTafseer" },
    { key: "arabicLanguage" },
    { key: "fiqhUsool" },
    { key: "hadithSciences" },
    { key: "takhassus" }
  ];

  const socialLinks = [
    { icon: Facebook, href: "#", label: "Facebook", color: "hover:border-[#DFC260] hover:bg-[#DFC260]/20 hover:text-[#F3E3AD]" },
    { icon: Youtube, href: "https://youtube.com/@al-itqaninstitute?si=yaSE2aOnS0KA0pHc", label: "YouTube", color: "hover:border-[#DFC260] hover:bg-[#DFC260]/20 hover:text-[#F3E3AD]" },
    { icon: Instagram, href: "#", label: "Instagram", color: "hover:border-[#DFC260] hover:bg-[#DFC260]/20 hover:text-[#F3E3AD]" },
    { icon: MessageCircle, href: "#", label: "WhatsApp", color: "hover:border-[#DFC260] hover:bg-[#DFC260]/20 hover:text-[#F3E3AD]" }
  ];

  return (
    <footer
      ref={footerRef}
      className="relative overflow-hidden bg-gradient-to-b from-[#0D4D2F] via-[#0A3E26] to-[#061A12] text-white"
    >
      {/* Gold Hairline Top Horizon */}
      <div className="gold-rule" />

      <div className="relative pt-20 pb-10 overflow-hidden">
        {/* Slow Parallax Islamic Geometric Pattern */}
        <motion.div
          aria-hidden="true"
          style={reducedMotion ? undefined : { y: patternY }}
          className="pointer-events-none absolute -inset-y-12 inset-x-0 islamic-mesh-dark opacity-70 will-change-transform"
        />

        {/* Soft Breathing Radial Gold Ambient Glow */}
        <motion.div
          aria-hidden="true"
          animate={
            inView && !reducedMotion
              ? { opacity: [0.35, 0.65, 0.35], scale: [1, 1.06, 1] }
              : { opacity: 0.4, scale: 1 }
          }
          transition={
            inView && !reducedMotion
              ? { duration: 7, repeat: Infinity, ease: "easeInOut" }
              : undefined
          }
          className="pointer-events-none absolute -top-24 left-1/4 w-[460px] h-[460px] rounded-full blur-3xl will-change-transform"
          style={{ background: "radial-gradient(circle, rgba(212,175,55,0.28) 0%, transparent 70%)" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-1/4 w-[380px] h-[380px] rounded-full blur-3xl opacity-35"
          style={{ background: "radial-gradient(circle, rgba(47,181,114,0.25) 0%, transparent 70%)" }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-12 lg:gap-8 mb-14">
            {/* Brand Section */}
            <div className="lg:col-span-4">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.55 }}
              >
                <Link href="/" className="flex items-center gap-4 mb-6 group">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full">
                    <Image
                      src="/logo.png"
                      alt="Al-Itqan Institute"
                      width={96}
                      height={96}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      priority
                    />
                  </div>
                  <div>
                    <h3 className="font-brand font-semibold text-xl text-white group-hover:text-[#F3E3AD] transition-colors">
                      {t("nav.brandName")}
                    </h3>
                    <p className="text-[#F3E3AD]/80 text-xs">{t("footer.subtitle")}</p>
                  </div>
                </Link>

                <p className={`text-white/80 text-sm leading-relaxed mb-7 max-w-sm ${isRTL ? "arabic-text" : ""}`}>
                  {t("footer.tagline")}
                </p>

                <div className="flex gap-3">
                  {socialLinks.map((social) => (
                    <a
                      key={social.label}
                      href={social.href}
                      className={`w-11 h-11 rounded-xl bg-white/10 text-white/90 flex items-center justify-center transition-all duration-200 border border-[#C9A84C]/30 hover:-translate-y-0.5 ${social.color}`}
                      aria-label={social.label}
                    >
                      <social.icon className="w-4 h-4" />
                    </a>
                  ))}
                </div>
              </motion.div>
            </div>

            {/* Quick Links */}
            <div className="lg:col-span-2">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.08, duration: 0.55 }}
              >
                <h4 className="font-display font-bold text-xl mb-5 text-[#F3E3AD]">
                  {t("footer.quickLinks")}
                </h4>
                <div className="w-10 h-px bg-gradient-to-r from-[#DFC260] to-transparent mb-5" />
                <ul className="space-y-3">
                  {quickLinks.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className={`group inline-flex items-center gap-2 text-white/80 hover:text-[#F3E3AD] transition-colors duration-200 text-sm ${isRTL ? "flex-row-reverse" : ""}`}
                      >
                        <link.icon className="w-3.5 h-3.5 text-[#DFC260] opacity-70 group-hover:opacity-100 transition-opacity" />
                        <span>{link.label}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </motion.div>
            </div>

            {/* Programs */}
            <div className="lg:col-span-3">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.14, duration: 0.55 }}
              >
                <h4 className={`font-display font-bold text-xl mb-5 text-[#F3E3AD] ${isRTL ? "arabic-text" : ""}`}>
                  {t("footer.ourPrograms")}
                </h4>
                <div className={`w-10 h-px bg-gradient-to-r from-[#DFC260] to-transparent mb-5 ${isRTL ? "ml-auto" : ""}`} />
                <ul className="space-y-2.5">
                  {programs.map((program) => (
                    <li key={program.key} className={`flex items-center gap-2.5 ${isRTL ? "flex-row-reverse" : ""}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-[#DFC260]/75 shrink-0" />
                      <span className={`text-white/80 text-sm hover:text-[#F3E3AD] transition-colors cursor-default ${isRTL ? "arabic-text" : ""}`}>
                        {t(`footer.programs.${program.key}`)}
                      </span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            </div>

            {/* Contact Info */}
            <div className="lg:col-span-3">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.2, duration: 0.55 }}
              >
                <h4 className="font-display font-bold text-xl mb-5 text-[#F3E3AD]">
                  {t("footer.contact")}
                </h4>
                <div className={`w-10 h-px bg-gradient-to-r from-[#DFC260] to-transparent mb-5 ${isRTL ? "ml-auto" : ""}`} />
                <ul className="space-y-4">
                  <li className={`flex items-start gap-3 group ${isRTL ? "flex-row-reverse" : ""}`}>
                    <div className="w-10 h-10 rounded-xl bg-white/10 border border-[#C9A84C]/35 flex items-center justify-center group-hover:border-[#F3E3AD] transition-colors shrink-0">
                      <Mail className="w-4 h-4 text-[#F3E3AD]" />
                    </div>
                    <div>
                      <p className="text-white/65 text-xs mb-0.5">{t("footer.contactLabels.email")}</p>
                      <a href="mailto:info@itqaninstitute.com" className="text-white hover:text-[#F3E3AD] transition-colors text-sm">
                        info@itqaninstitute.com
                      </a>
                    </div>
                  </li>
                  <li className={`flex items-start gap-3 group ${isRTL ? "flex-row-reverse" : ""}`}>
                    <div className="w-10 h-10 rounded-xl bg-white/10 border border-[#C9A84C]/35 flex items-center justify-center group-hover:border-[#F3E3AD] transition-colors shrink-0">
                      <Phone className="w-4 h-4 text-[#F3E3AD]" />
                    </div>
                    <div>
                      <p className="text-white/65 text-xs mb-0.5">{t("footer.contactLabels.phone")}</p>
                      <a href="tel:+923434487450" className="text-white hover:text-[#F3E3AD] transition-colors text-sm tabular-nums">
                        +923434487450
                      </a>
                    </div>
                  </li>
                  <li className={`flex items-start gap-3 group ${isRTL ? "flex-row-reverse" : ""}`}>
                    <div className="w-10 h-10 rounded-xl bg-white/10 border border-[#C9A84C]/35 flex items-center justify-center group-hover:border-[#F3E3AD] transition-colors shrink-0">
                      <MapPin className="w-4 h-4 text-[#F3E3AD]" />
                    </div>
                    <div className={isRTL ? "text-right" : ""}>
                      <p className="text-white/65 text-xs mb-0.5">{t("footer.contactLabels.location")}</p>
                      <span className={`text-white text-sm ${isRTL ? "arabic-text" : ""}`}>{t("footer.onlineClasses")}</span>
                    </div>
                  </li>
                </ul>

                <div className="mt-6 pt-5 border-t border-white/15">
                  <p className={`text-white/75 text-xs flex flex-wrap items-center gap-2 ${isRTL ? "flex-row-reverse" : ""}`}>
                    <span className="text-[#F3E3AD] font-medium">{t("footer.languages")}:</span>
                    <span className="text-white/90">
                      {[t("languages.en"), t("languages.ur"), t("languages.ar")].join(" · ")}
                    </span>
                  </p>
                </div>
              </motion.div>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="gold-rule mb-6" />
          <div className={`flex flex-col md:flex-row items-center justify-between gap-4 ${isRTL ? "md:flex-row-reverse" : ""}`}>
            <p className={`text-white/75 text-sm flex flex-wrap items-center justify-center md:justify-start gap-1 ${isRTL ? "md:text-right arabic-text" : "md:text-left"}`}>
              © <span suppressHydrationWarning>{new Date().getFullYear()}</span> {t("footer.rights")}
              <span className="inline-flex items-center gap-1 ml-2">
                {t("footer.madeWith")} <Heart className="w-3 h-3 text-[#DFC260] fill-[#DFC260]" /> {t("footer.forUmmah")}
              </span>
            </p>
            <div className={`flex gap-6 text-sm ${isRTL ? "flex-row-reverse" : ""}`}>
              {[
                { href: "/privacy", label: t("footer.privacyPolicy") },
                { href: "/terms", label: t("footer.termsService") }
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-white/75 hover:text-[#F3E3AD] transition-colors inline-flex items-center gap-1 group"
                >
                  {link.label}
                  <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
