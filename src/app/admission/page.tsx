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
    <main className="min-h-screen bg-[var(--background)]">
      <Navbar />

      {/* Clean Hero Section — Bismillah stacked cleanly above badge (no overlap) */}
      <section className="relative pt-28 sm:pt-32 pb-14 sm:pb-16 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <Image
            src="/admission-hero.png"
            alt={copy.title}
            fill
            priority
            className="object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(135deg, rgba(13, 77, 47, 0.90) 0%, rgba(26, 122, 74, 0.84) 50%, rgba(13, 77, 47, 0.92) 100%)",
            }}
          />
        </div>

        <div
          dir={isRTL ? "rtl" : "ltr"}
          className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center text-center gap-4"
        >
          <p className="arabic-text text-[#C9A84C] text-2xl sm:text-3xl md:text-4xl leading-relaxed drop-shadow">
            {copy.bismillah}
          </p>

          <span className="inline-block px-4 py-1.5 rounded-full bg-[#C9A84C]/20 border border-[#C9A84C]/40 text-[#FDF6E3] text-xs sm:text-sm font-semibold uppercase tracking-wider">
            {copy.badge}
          </span>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold font-display text-white leading-tight drop-shadow-md">
            {copy.title}
          </h1>

          <p className="text-white/90 text-base sm:text-lg max-w-2xl leading-relaxed">
            {copy.subtitle}
          </p>
        </div>
      </section>

      {/* 4-Step Wizard */}
      <section className="py-8 sm:py-12">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <Suspense
            fallback={
              <div className="rounded-3xl border border-[var(--border)] bg-[var(--background-card)] p-10 text-center text-[var(--text-muted)]">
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
