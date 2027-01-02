"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { Award, Users, Globe, BookOpen, GraduationCap, Heart } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { TiltCard3D, AnimatedCounter } from "@/components/cinematic";

const stats = [
  { value: "500+", labelKey: "about.stats.students", icon: Users },
  { value: "24", labelKey: "about.stats.courses", icon: BookOpen },
  { value: "6", labelKey: "about.stats.experience", icon: Award }
];

const values = [
  { icon: GraduationCap, titleKey: "about.values.authentic.title", descKey: "about.values.authentic.desc" },
  { icon: Heart, titleKey: "about.values.studentCentered.title", descKey: "about.values.studentCentered.desc" },
  { icon: Globe, titleKey: "about.values.global.title", descKey: "about.values.global.desc" },
  { icon: Award, titleKey: "about.values.excellence.title", descKey: "about.values.excellence.desc" }
];

const methodology = [
  { step: "01", titleKey: "about.methodology.oneToOne.title", descKey: "about.methodology.oneToOne.desc" },
  { step: "02", titleKey: "about.methodology.structured.title", descKey: "about.methodology.structured.desc" },
  { step: "03", titleKey: "about.methodology.flexible.title", descKey: "about.methodology.flexible.desc" },
  { step: "04", titleKey: "about.methodology.recorded.title", descKey: "about.methodology.recorded.desc" },
  { step: "05", titleKey: "about.methodology.tracking.title", descKey: "about.methodology.tracking.desc" },
  { step: "06", titleKey: "about.methodology.certification.title", descKey: "about.methodology.certification.desc" }
];

interface Particle {
  id: number;
  x: number;
  y: number;
  delay: number;
  duration: number;
}

export default function AboutPage() {
  const { t, isRTL, language } = useTranslation();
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

  return (
    <main className="min-h-screen bg-[var(--background)] text-[var(--text-primary)] transition-colors duration-300">
      <Navbar />

      {/* Cinematic Hero */}
      <section className="relative pt-32 pb-20 min-h-[58vh] flex items-center overflow-hidden bg-[#08331F]">
        <div className="absolute inset-0 z-0">
          <Image
            src="/about-hero.png"
            alt={t("about.heroAlt") || "About Us"}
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

          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[var(--background)] to-transparent" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          >
            <p className="arabic-text text-[#D4AF37] text-2xl md:text-3xl lg:text-4xl leading-relaxed mb-5">
              {t("hero.bismillah")}
            </p>

            <div className="inline-flex items-center gap-2.5 text-[#F3E3AD]/85 text-xs font-semibold uppercase tracking-[0.2em] mb-4">
              <span className="h-px w-8 bg-[#D4AF37]/50" />
              <span>{t("about.subtitle") || "About Us"}</span>
              <span className="h-px w-8 bg-[#D4AF37]/50" />
            </div>

            <h1
              className={`font-display text-4xl md:text-5xl lg:text-6xl font-semibold mb-6 ${isRTL ? "arabic-text" : ""}`}
              style={{ textShadow: "0 10px 40px rgba(0,0,0,0.65)" }}
            >
              <span className="bg-gradient-to-br from-white via-[#F5F1E6] to-[#D4AF37] bg-clip-text text-transparent">
                {t("about.title")}
              </span>
            </h1>

            <p className={`text-[#C5D1C8] text-base md:text-lg max-w-3xl mx-auto leading-relaxed ${isRTL ? "arabic-text" : ""}`}>
              {t("about.description")}
            </p>
          </motion.div>
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none hidden md:block absolute bottom-16 left-10 w-24 h-24 rounded-full border border-[#D4AF37]/20 animate-rotate-slow"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none hidden md:block absolute top-32 right-10 w-32 h-32 rounded-full border border-[#D4AF37]/15 animate-rotate-slow"
          style={{ animationDirection: "reverse" }}
        />
      </section>

      {/* Mission & Vision */}
      <section className="py-20 bg-[var(--background)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className={`grid grid-cols-1 lg:grid-cols-2 gap-12 items-center ${isRTL ? "lg:grid-flow-dense" : ""}`}>
            <motion.div
              initial={{ opacity: 0, x: isRTL ? 24 : -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className={isRTL ? "lg:col-start-2" : ""}
            >
              <h2 className={`font-display text-[var(--text-primary)] text-3xl md:text-4xl font-semibold mb-6 ${isRTL ? "arabic-text text-right" : ""}`}>
                {t("about.missionVision.title")}
              </h2>
              <div className={`space-y-4 text-[var(--text-secondary)] leading-relaxed ${isRTL ? "arabic-text text-right" : ""}`}>
                <p>
                  <strong className="text-[var(--gold-text)]">{t("about.mission.title")}:</strong> {t("about.mission.text")}
                </p>
                <p>
                  <strong className="text-[var(--gold-text)]">{t("about.vision.title")}:</strong> {t("about.vision.text")}
                </p>
                <p>{t("about.belief")}</p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: isRTL ? -24 : 24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className={isRTL ? "lg:col-start-1" : ""}
            >
              <TiltCard3D maxTilt={6} className="rounded-full max-w-[340px] mx-auto">
                <div className="aspect-square w-full shrink-0 overflow-hidden rounded-full">
                  <Image
                    src="/logo.png"
                    alt={t("about.logoAlt") || "Al-Itqan Institute"}
                    width={512}
                    height={512}
                    className="h-full w-full object-cover"
                    priority
                  />
                </div>
              </TiltCard3D>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Scholar Profile */}
      <section className="py-20 bg-[var(--background-green)] border-y border-[var(--border)] islamic-mesh-light dark:islamic-mesh-dark">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="text-center mb-12"
          >
            <span className="text-[var(--gold-text)] text-xs font-semibold uppercase tracking-[0.2em]">
              {t("about.scholar.subtitle")}
            </span>
            <h2 className={`font-display text-[var(--text-primary)] text-3xl md:text-5xl font-semibold mt-3 ${isRTL ? "arabic-text" : ""}`}>
              {t("about.scholar.title")}
            </h2>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="glass-gold rounded-3xl p-8 md:p-12 max-w-4xl mx-auto mb-12"
          >
            <div className={`flex flex-col md:flex-row gap-8 items-center ${isRTL ? "md:flex-row-reverse" : ""}`}>
              <div className="w-36 h-36 md:w-44 md:h-44 rounded-full overflow-hidden flex-shrink-0 ring-2 ring-[var(--gold)] ring-offset-4 ring-offset-[var(--background-card)] shadow-[0_0_40px_rgba(212,175,55,0.22)]">
                <Image
                  src="/Dr_Noorurrahman_hazarvi.jpeg"
                  alt={t("about.scholar.name")}
                  width={176}
                  height={176}
                  className="w-full h-full object-cover"
                  priority
                />
              </div>

              <div className={`text-center md:text-left ${isRTL ? "md:text-right" : ""}`}>
                <h3 className={`font-display text-[var(--text-primary)] text-2xl md:text-3xl font-semibold mb-1.5 ${isRTL ? "arabic-text" : ""}`}>
                  {t("about.scholar.name")}
                </h3>
                <p className="text-[var(--gold-text)] font-semibold mb-5 arabic-text">
                  {language === "en" ? "(Hafizahullah)" : language === "ar" ? "حفظه الله" : "حفظہ اللہ"}
                </p>

                <div className={`space-y-2.5 text-[var(--text-secondary)] text-sm ${isRTL ? "arabic-text" : ""}`}>
                  <p className={`flex items-center gap-2.5 ${isRTL ? "justify-center md:justify-end flex-row-reverse" : "justify-center md:justify-start"}`}>
                    <GraduationCap className="w-4 h-4 text-[var(--gold)] shrink-0" />
                    <span className="font-semibold text-[var(--text-primary)]">{t("about.scholar.credentials.phd")}</span>
                  </p>
                  <p className={`flex items-center gap-2.5 ${isRTL ? "justify-center md:justify-end flex-row-reverse" : "justify-center md:justify-start"}`}>
                    <BookOpen className="w-4 h-4 text-[var(--gold)] shrink-0" />
                    <span className="font-semibold text-[var(--text-primary)]">{t("about.scholar.credentials.kharij")}</span>
                  </p>
                  <p className={`flex items-center gap-2.5 ${isRTL ? "justify-center md:justify-end flex-row-reverse" : "justify-center md:justify-start"}`}>
                    <Award className="w-4 h-4 text-[var(--gold)] shrink-0" />
                    <span className="font-semibold text-[var(--text-primary)]">{t("about.scholar.credentials.doctorate")}</span>
                  </p>
                  <p className={`flex items-center gap-2.5 ${isRTL ? "justify-center md:justify-end flex-row-reverse" : "justify-center md:justify-start"}`}>
                    <Award className="w-4 h-4 text-[#1A7A4A] dark:text-[#2FB572] shrink-0" />
                    <span className="font-medium text-[var(--gold-text)]">{t("about.scholar.credentials.rashidHead")}</span>
                  </p>
                  <p className={`flex items-center gap-2.5 ${isRTL ? "justify-center md:justify-end flex-row-reverse" : "justify-center md:justify-start"}`}>
                    <Award className="w-4 h-4 text-[#1A7A4A] dark:text-[#2FB572] shrink-0" />
                    <span className="font-medium text-[var(--gold-text)]">{t("about.scholar.credentials.haqqaniaMember")}</span>
                  </p>
                  <p className={`flex items-center gap-2.5 ${isRTL ? "justify-center md:justify-end flex-row-reverse" : "justify-center md:justify-start"}`}>
                    <Award className="w-4 h-4 text-[#1A7A4A] dark:text-[#2FB572] shrink-0" />
                    <span className="font-medium text-[var(--gold-text)]">{t("about.scholar.credentials.ghazaliCoordinator")}</span>
                  </p>
                  <p className={`flex items-center gap-2.5 ${isRTL ? "justify-center md:justify-end flex-row-reverse" : "justify-center md:justify-start"}`}>
                    <Award className="w-4 h-4 text-[#1A7A4A] dark:text-[#2FB572] shrink-0" />
                    <span className="font-medium text-[var(--gold-text)]">{t("about.scholar.credentials.expertise")}</span>
                  </p>
                </div>

                {/* Recognition Highlight */}
                <div className="mt-6 p-4 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)]">
                  <p className={`text-[var(--text-secondary)] text-sm italic leading-relaxed ${isRTL ? "arabic-text" : ""}`}>
                    {t("about.scholar.recognition")}
                  </p>
                </div>

                {/* WhatsApp CTA */}
                <div className="mt-6">
                  <a
                    href="https://wa.me/923434487450"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-3 px-6 py-3 bg-gradient-to-r from-[#1F8A56] to-[#12623D] hover:from-[#25A165] hover:to-[#167649] border border-[#D4AF37]/30 text-[#F5F1E6] rounded-xl transition-all duration-200 text-sm font-semibold shadow-lg hover:-translate-y-0.5"
                  >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.29.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.742.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.884 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                    </svg>
                    {t("about.scholar.contactWhatsApp")}
                  </a>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Bio Sections */}
          <div className="space-y-5 max-w-4xl mx-auto">
            {[
              { titleKey: "about.scholar.fullBio.introTitle", textKey: "about.scholar.fullBio.intro" },
              { titleKey: "about.scholar.fullBio.educationTitle", textKey: "about.scholar.fullBio.education" },
              { titleKey: "about.scholar.fullBio.teachingTitle", textKey: "about.scholar.fullBio.teaching" },
              { titleKey: "about.scholar.fullBio.currentTitle", textKey: "about.scholar.fullBio.current" },
              { titleKey: "about.scholar.fullBio.expertiseTitle", textKey: "about.scholar.fullBio.expertise" },
              { titleKey: "about.scholar.fullBio.researchTitle", textKey: "about.scholar.fullBio.research" },
              { titleKey: "about.scholar.fullBio.supervisionTitle", textKey: "about.scholar.fullBio.supervision" },
              { titleKey: "about.scholar.fullBio.languagesTitle", textKey: "about.scholar.fullBio.languages" },
            ].map((section) => (
              <motion.div
                key={section.titleKey}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45 }}
                className="glass-gold rounded-2xl p-6 md:p-8 border border-[var(--border)]"
              >
                <h3 className={`font-display text-[var(--gold-text)] text-2xl font-semibold mb-3 ${isRTL ? "arabic-text" : ""}`}>
                  {t(section.titleKey)}
                </h3>
                <p className={`text-[var(--text-secondary)] leading-relaxed ${isRTL ? "arabic-text" : ""}`}>
                  {t(section.textKey)}
                </p>
              </motion.div>
            ))}

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.45 }}
              className="glass-gold rounded-2xl p-6 md:p-8"
            >
              <h3 className={`font-display text-[var(--gold-text)] text-2xl font-semibold mb-3 ${isRTL ? "arabic-text" : ""}`}>
                {t("about.scholar.fullBio.conclusionTitle")}
              </h3>
              <p className={`text-[var(--text-primary)] leading-relaxed ${isRTL ? "arabic-text" : ""}`}>
                {t("about.scholar.fullBio.conclusion")}
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="py-20 bg-[var(--background)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="text-center mb-14"
          >
            <span className="text-[var(--gold-text)] text-xs font-semibold uppercase tracking-[0.2em]">
              {t("about.values.subtitle")}
            </span>
            <h2 className={`font-display text-[var(--text-primary)] text-3xl md:text-5xl font-semibold mt-3 ${isRTL ? "arabic-text" : ""}`}>
              {t("about.values.title")}
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {values.map((value, index) => (
              <motion.div
                key={value.titleKey}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: index * 0.08 }}
              >
                <TiltCard3D maxTilt={6} className="h-full rounded-2xl">
                  <div className="glass-gold p-7 rounded-2xl border border-[var(--border)] hover:border-[var(--gold)] text-center h-full transition-colors">
                    <div className="w-14 h-14 rounded-2xl bg-[var(--gold-soft)] border border-[var(--border)] flex items-center justify-center mx-auto mb-5">
                      <value.icon className="w-6 h-6 text-[var(--gold-text)]" />
                    </div>
                    <h3 className={`font-display text-[var(--text-primary)] font-semibold text-xl mb-2 ${isRTL ? "arabic-text" : ""}`}>
                      {t(value.titleKey)}
                    </h3>
                    <p className={`text-[var(--text-muted)] text-sm leading-relaxed ${isRTL ? "arabic-text" : ""}`}>
                      {t(value.descKey)}
                    </p>
                  </div>
                </TiltCard3D>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats Strip (existing numbers animated) */}
      <section className="py-16 bg-[var(--background-green)] border-y border-[var(--border)] islamic-mesh-light dark:islamic-mesh-dark">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            {stats.map((stat, index) => (
              <motion.div
                key={stat.labelKey}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="text-center glass-gold rounded-2xl p-8"
              >
                <stat.icon className="w-7 h-7 text-[var(--gold)] mx-auto mb-4" />
                <p className="font-display text-5xl font-bold text-emerald-gold dark:text-gold-gradient mb-2">
                  <AnimatedCounter value={stat.value} />
                </p>
                <p className={`text-[var(--text-secondary)] text-sm ${isRTL ? "arabic-text" : ""}`}>{t(stat.labelKey)}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Teaching Methodology */}
      <section className="py-20 bg-[var(--background)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="text-center mb-12"
          >
            <h2 className={`font-display text-[var(--text-primary)] text-3xl md:text-5xl font-semibold mb-4 ${isRTL ? "arabic-text" : ""}`}>
              {t("about.methodology.title")}
            </h2>
            <p className={`text-[var(--text-muted)] max-w-2xl mx-auto ${isRTL ? "arabic-text" : ""}`}>
              {t("about.methodology.subtitle")}
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {methodology.map((item, index) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: index * 0.07 }}
              >
                <TiltCard3D maxTilt={6} className="h-full rounded-2xl">
                  <div className={`glass-gold p-7 rounded-2xl border border-[var(--border)] hover:border-[var(--gold)] relative h-full transition-colors ${isRTL ? "arabic-text" : ""}`}>
                    <span className="font-display text-[var(--gold-text)] text-sm font-semibold tracking-widest block mb-3 tabular-nums">
                      {item.step}.
                    </span>
                    <h3 className="font-display text-[var(--text-primary)] font-semibold text-xl mb-2">
                      {t(item.titleKey)}
                    </h3>
                    <p className="text-[var(--text-muted)] text-sm leading-relaxed">
                      {t(item.descKey)}
                    </p>
                  </div>
                </TiltCard3D>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
