"use client";

import { motion } from "framer-motion";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { FileText, Scale, BookOpen, AlertCircle } from "lucide-react";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)] relative overflow-x-clip">
      <Navbar />

      <main className="relative pt-28 sm:pt-36 pb-20 islamic-mesh-light">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-10 left-1/2 -translate-x-1/2 w-[640px] max-w-full h-64 rounded-full blur-3xl opacity-30"
          style={{
            background: "radial-gradient(circle, rgba(212, 175, 55, 0.22) 0%, transparent 70%)",
          }}
        />

        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="text-center mb-12"
          >
            <div className="w-20 h-20 rounded-2xl glass-gold flex items-center justify-center mx-auto mb-6 shadow-gold-glow">
              <Scale className="w-10 h-10 text-[var(--gold-text)]" />
            </div>
            <h1 className="text-4xl md:text-5xl font-bold font-display text-[var(--text-primary)] mb-4">
              Terms of Service
            </h1>
            <p className="text-[var(--text-secondary)] max-w-xl mx-auto">
              Please read these terms carefully before using our services.
            </p>
            <div className="gold-rule max-w-xs mx-auto mt-6" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.15 }}
            className="glass-gold rounded-3xl p-8 sm:p-10 space-y-8 text-[var(--text-primary)]"
          >
            <section className="pb-6 border-b border-[var(--border)]">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[var(--gold-soft)] border border-[var(--border)] flex items-center justify-center flex-shrink-0">
                  <BookOpen className="w-5 h-5 text-[var(--gold-text)]" />
                </div>
                <h2 className="text-2xl font-display font-semibold text-[var(--text-primary)]">Educational Services</h2>
              </div>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                Al-Itqan Institute for Islamic &amp; Arabic Studies provides online Islamic education services.
                By enrolling in our courses, you agree to participate actively, complete assignments,
                and follow the guidance of our qualified teachers.
              </p>
            </section>

            <section className="pb-6 border-b border-[var(--border)]">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[var(--gold-soft)] border border-[var(--border)] flex items-center justify-center flex-shrink-0">
                  <FileText className="w-5 h-5 text-[var(--gold-text)]" />
                </div>
                <h2 className="text-2xl font-display font-semibold text-[var(--text-primary)]">Registration &amp; Accounts</h2>
              </div>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                You must provide accurate information during registration. You are responsible for
                maintaining the confidentiality of your account credentials and for all activities
                that occur under your account.
              </p>
            </section>

            <section className="pb-6 border-b border-[var(--border)]">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[var(--gold-soft)] border border-[var(--border)] flex items-center justify-center flex-shrink-0">
                  <AlertCircle className="w-5 h-5 text-[var(--gold-text)]" />
                </div>
                <h2 className="text-2xl font-display font-semibold text-[var(--text-primary)]">Code of Conduct</h2>
              </div>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                Students are expected to maintain respectful behavior during classes, be punctual,
                and adhere to Islamic etiquette. Any inappropriate behavior may result in suspension
                or termination of enrollment.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-display font-semibold text-[var(--text-primary)] mb-4">Contact Us</h2>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                For questions about these Terms of Service, please contact us at:{" "}
                <a href="mailto:info@itqaninstitute.com" className="text-[var(--gold-text)] hover:underline underline-offset-4 transition-colors font-semibold">
                  info@itqaninstitute.com
                </a>
              </p>
            </section>
          </motion.div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
