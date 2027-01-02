"use client";

import { Suspense } from "react";
import Image from "next/image";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { AdmissionWizard } from "@/components/admission/AdmissionWizard";
import { useTranslation } from "@/hooks/use-translation";
import { getAdmissionCopy } from "@/lib/admission/i18n";

function AdmissionPageContent() {
  const { language, isRTL } = useTranslation();
  const copy = getAdmissionCopy(language);

  return (
    <main className="min-h-screen bg-[var(--background)] text-[var(--text-primary)] relative overflow-x-clip">
      <Navbar />

      {/* Cinematic Dark Hero Section — Bismillah stacked cleanly above badge (no overlap) */}
      <section className="relative pt-28 sm:pt-36 pb-16 sm:pb-20 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <Image
            src="/admission-hero.png"
            alt={copy.title}
            fill
            priority
            className="object-cover scale-105 opacity-35"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(135deg, rgba(10, 56, 35, 0.90) 0%, rgba(20, 105, 65, 0.82) 50%, rgba(13, 77, 47, 0.92) 100%)",
            }}
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "radial-gradient(ellipse 65% 55% at 50% 30%, rgba(212, 175, 55, 0.18) 0%, rgba(31, 138, 86, 0.12) 45%, transparent 72%)",
            }}
          />
          <div className="absolute inset-0 islamic-mesh-dark opacity-70 pointer-events-none" />
        </div>

        {/* Subtle golden halo ring behind title */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] h-[540px] rounded-full border border-[#D4AF37]/15 opacity-60 hidden sm:block"
        />

        <div
          dir={isRTL ? "rtl" : "ltr"}
          className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center text-center gap-4"
        >
          <p className="arabic-text text-[#F3E3AD] text-2xl sm:text-3xl md:text-4xl leading-relaxed drop-shadow-[0_4px_24px_rgba(212,175,55,0.35)]">
            {copy.bismillah}
          </p>

          <span className="inline-block px-4 py-1.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#F3E3AD] text-xs sm:text-sm font-semibold uppercase tracking-[0.18em] backdrop-blur-md">
            {copy.badge}
          </span>

          <h1 className="text-3xl sm:text-5xl md:text-6xl font-semibold font-display text-gold-gradient leading-tight tracking-tight drop-shadow-md">
            {copy.title}
          </h1>

          <p className="text-[#C5D1C8] text-base sm:text-lg max-w-2xl leading-relaxed">
            {copy.subtitle}
          </p>
        </div>

        {/* Gold hairline divider */}
        <div className="absolute bottom-0 inset-x-0 gold-rule" />
      </section>

      {/* 4-Step Wizard */}
      <section className="relative py-10 sm:py-16 islamic-mesh-light">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[780px] max-w-full h-72 rounded-full blur-3xl opacity-25"
          style={{
            background: "radial-gradient(circle, rgba(212, 175, 55, 0.25) 0%, transparent 70%)",
          }}
        />
        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <Suspense
            fallback={
              <div className="glass-gold rounded-3xl p-10 text-center text-[var(--text-secondary)]">
                Loading admission form...
              </div>
            }
          >
            <AdmissionWizard />
          </Suspense>
        </div>
      </section>

      <Footer />
    </main>
  );
}

export default function AdmissionPage() {
  return <AdmissionPageContent />;
}
