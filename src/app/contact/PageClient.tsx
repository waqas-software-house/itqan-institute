"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { Mail, Phone, MapPin, Clock, Send, MessageCircle, CheckCircle } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { TiltCard3D } from "@/components/cinematic";

interface Particle {
  id: number;
  x: number;
  y: number;
  delay: number;
  duration: number;
}

export default function ContactPage() {
  const { t, isRTL } = useTranslation();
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

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: ""
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState("");

  const contactInfo = [
    {
      icon: Mail,
      title: t("contact.emailUs"),
      details: ["info@itqaninstitute.com"],
      color: "#2FB572"
    },
    {
      icon: Phone,
      title: t("contact.callWhatsApp"),
      details: ["+923434487450", "03332101512 (Mulana Dr. Noor ur Rahman Hazarvi)"],
      color: "#D4AF37"
    },
    {
      icon: MapPin,
      title: t("contact.location"),
      details: [t("footer.onlineClasses"), t("contact.headquarters") || "Headquarters: Pakistan"],
      color: "#38C480"
    },
    {
      icon: Clock,
      title: t("contact.officeHours"),
      details: [t("contact.hours") || "Mon-Sat: 9AM - 9PM", t("contact.sundayHours") || "Sunday: 10AM - 6PM"],
      color: "#F3E3AD"
    }
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError("");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || t("contact.error") || "Failed to send message");
      }

      setIsSubmitted(true);
    } catch (err: unknown) {
      console.error("Submission error:", err);
      setError(err instanceof Error ? err.message : "An error occurred. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  };

  return (
    <main className="min-h-screen bg-[var(--background)] text-[var(--text-primary)] transition-colors duration-300">
      <Navbar />

      {/* Hero Section */}
      <section className="relative pt-32 pb-16 min-h-[44vh] flex items-center overflow-hidden bg-[#08331F]">
        <div className="absolute inset-0 z-0">
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(145deg, rgba(9, 52, 32, 0.96) 0%, rgba(20, 105, 65, 0.88) 50%, rgba(10, 58, 36, 0.98) 100%)"
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background: "radial-gradient(ellipse at center, rgba(212, 175, 55, 0.16) 0%, transparent 62%)"
            }}
          />
          <div className="absolute inset-0 islamic-mesh-dark opacity-65" />

          {particles.map((particle) => (
            <motion.div
              key={particle.id}
              className="absolute w-1.5 h-1.5 rounded-full bg-[#D4AF37]/40"
              style={{ left: `${particle.x}%`, top: `${particle.y}%` }}
              animate={{ y: [-18, 18, -18], x: [-8, 8, -8], opacity: [0.2, 0.55, 0.2] }}
              transition={{ duration: particle.duration, delay: particle.delay, repeat: Infinity, ease: "easeInOut" }}
            />
          ))}
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[var(--background)] to-transparent" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
          >
            <p className="arabic-text text-[#D4AF37] text-xl md:text-2xl lg:text-3xl leading-relaxed mb-4">
              {t("hero.bismillah")}
            </p>
            <div className="inline-flex items-center gap-2.5 text-[#F3E3AD]/85 text-xs font-semibold uppercase tracking-[0.2em] mb-4">
              <span className="h-px w-8 bg-[#D4AF37]/50" />
              <span>{t("contact.subtitle") || "Get in Touch"}</span>
              <span className="h-px w-8 bg-[#D4AF37]/50" />
            </div>
            <h1 className={`font-display text-4xl md:text-5xl lg:text-6xl font-semibold mb-4 ${isRTL ? "arabic-text" : ""}`}>
              <span className="bg-gradient-to-br from-white via-[#F5F1E6] to-[#D4AF37] bg-clip-text text-transparent">
                {t("contact.title") || "Contact Us"}
              </span>
            </h1>
            <p className={`text-[#C5D1C8] text-base md:text-lg max-w-2xl mx-auto leading-relaxed ${isRTL ? "arabic-text" : ""}`}>
              {t("contact.description") || "We're here to help you on your learning journey"}
            </p>
          </motion.div>
        </div>
      </section>

      {/* Contact Info Cards */}
      <section className="py-14 bg-[var(--background)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {contactInfo.map((info, index) => (
              <motion.div
                key={info.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: index * 0.07 }}
              >
                <TiltCard3D maxTilt={6} className="h-full rounded-2xl">
                  <div className="glass-gold p-6 rounded-2xl border border-[var(--border)] hover:border-[var(--gold)] text-center h-full transition-colors">
                    <div
                      className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-[var(--border)]"
                      style={{ backgroundColor: `${info.color}20` }}
                    >
                      <info.icon className="w-6 h-6" style={{ color: info.color }} />
                    </div>
                    <h3 className={`font-display text-[var(--text-primary)] font-semibold text-xl mb-2 ${isRTL ? "arabic-text" : ""}`}>
                      {info.title}
                    </h3>
                    {info.details.map((detail, i) => (
                      <p key={i} className="text-[var(--text-muted)] text-sm leading-relaxed">
                        {detail}
                      </p>
                    ))}
                  </div>
                </TiltCard3D>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Form & Quick Contact */}
      <section className="py-16 bg-[var(--background-green)] border-t border-[var(--border)] islamic-mesh-light dark:islamic-mesh-dark">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className={`grid grid-cols-1 lg:grid-cols-2 gap-10 ${isRTL ? "lg:grid-flow-dense" : ""}`}>
            {/* Contact Form */}
            <motion.div
              initial={{ opacity: 0, x: isRTL ? 24 : -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className={isRTL ? "lg:col-start-2" : ""}
            >
              <div className="glass-gold rounded-3xl p-8">
                <h2 className={`font-display text-[var(--text-primary)] text-3xl font-semibold mb-6 ${isRTL ? "arabic-text" : ""}`}>
                  {t("contact.sendMessage")}
                </h2>

                {error && (
                  <div className={`mb-6 p-4 bg-red-500/10 border border-red-500/35 text-red-700 dark:text-red-200 rounded-xl text-sm ${isRTL ? "text-right arabic-text" : ""}`}>
                    {error}
                  </div>
                )}

                {isSubmitted ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-center py-10"
                  >
                    <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center mx-auto mb-4">
                      <CheckCircle className="w-8 h-8 text-emerald-700 dark:text-[#2FB572]" />
                    </div>
                    <h3 className={`font-display text-[var(--text-primary)] text-2xl font-semibold mb-2 ${isRTL ? "arabic-text" : ""}`}>
                      {t("contact.messageSent")}
                    </h3>
                    <p className={`text-[var(--text-secondary)] ${isRTL ? "arabic-text" : ""}`}>
                      {t("contact.thankYouMessage")}
                    </p>
                  </motion.div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-5">
                    <div className={isRTL ? "text-right" : ""}>
                      <label className={`block text-[var(--text-secondary)] text-sm font-medium mb-2 ${isRTL ? "arabic-text" : ""}`}>
                        {t("contact.yourName")} *
                      </label>
                      <input
                        type="text"
                        name="name"
                        required
                        value={formData.name}
                        onChange={handleChange}
                        className={`w-full px-4 py-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--input-text)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--gold)] transition-colors ${isRTL ? "text-right" : ""}`}
                        placeholder={t("admission.placeholders.fullName")}
                      />
                    </div>

                    <div className={isRTL ? "text-right" : ""}>
                      <label className={`block text-[var(--text-secondary)] text-sm font-medium mb-2 ${isRTL ? "arabic-text" : ""}`}>
                        {t("contact.emailAddress")} *
                      </label>
                      <input
                        type="email"
                        name="email"
                        required
                        value={formData.email}
                        onChange={handleChange}
                        className={`w-full px-4 py-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--input-text)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--gold)] transition-colors ${isRTL ? "text-right" : ""}`}
                        placeholder={t("admission.placeholders.email")}
                      />
                    </div>

                    <div className={isRTL ? "text-right" : ""}>
                      <label className={`block text-[var(--text-secondary)] text-sm font-medium mb-2 ${isRTL ? "arabic-text" : ""}`}>
                        {t("contact.subject")} *
                      </label>
                      <select
                        name="subject"
                        required
                        value={formData.subject}
                        onChange={handleChange}
                        className={`w-full px-4 py-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--input-text)] focus:outline-none focus:border-[var(--gold)] transition-colors ${isRTL ? "text-right" : ""}`}
                      >
                        <option value="">{t("contact.selectSubject")}</option>
                        <option value="admission">{t("contact.admissionInquiry")}</option>
                        <option value="course">{t("contact.courseQuestion")}</option>
                        <option value="technical">{t("contact.technicalSupport")}</option>
                        <option value="payment">{t("contact.paymentIssue")}</option>
                        <option value="feedback">{t("contact.feedback")}</option>
                        <option value="other">{t("contact.other")}</option>
                      </select>
                    </div>

                    <div className={isRTL ? "text-right" : ""}>
                      <label className={`block text-[var(--text-secondary)] text-sm font-medium mb-2 ${isRTL ? "arabic-text" : ""}`}>
                        {t("contact.message")} *
                      </label>
                      <textarea
                        name="message"
                        required
                        rows={5}
                        value={formData.message}
                        onChange={handleChange}
                        className={`w-full px-4 py-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--input-text)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--gold)] transition-colors resize-none ${isRTL ? "text-right" : ""}`}
                        placeholder={t("contact.requirementsPlaceholder")}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className={`cinematic-sheen w-full bg-gradient-to-r from-[#E8C96A] via-[#D4AF37] to-[#A88224] hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed text-[#06140E] font-semibold py-3.5 rounded-xl transition-all duration-200 flex items-center justify-center gap-2 shadow-[0_14px_34px_-12px_rgba(212,175,55,0.55)] ${isRTL ? "flex-row-reverse arabic-text" : ""}`}
                    >
                      {isSubmitting ? (
                        <>
                          <div className="w-5 h-5 border-2 border-[#06140E] border-t-transparent rounded-full animate-spin" />
                          {t("contact.sending")}
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          {t("contact.send")}
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            </motion.div>

            {/* Quick Contact Options */}
            <motion.div
              initial={{ opacity: 0, x: isRTL ? -24 : 24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className={`space-y-6 ${isRTL ? "lg:col-start-1" : ""}`}
            >
              {/* WhatsApp Quick Connect */}
              <div className="rounded-3xl p-8 bg-gradient-to-br from-[#0F3F2B] via-[#0A2B1D] to-[#071A12] border border-[#2FB572]/35 shadow-cinematic text-[#F5F1E6]">
                <div className={`flex items-center gap-4 mb-4 ${isRTL ? "flex-row-reverse" : ""}`}>
                  <div className="w-14 h-14 rounded-2xl bg-[#2FB572]/20 border border-[#2FB572]/40 flex items-center justify-center">
                    <MessageCircle className="w-7 h-7 text-[#2FB572]" />
                  </div>
                  <div className={isRTL ? "text-right" : ""}>
                    <h3 className={`font-display text-2xl font-semibold ${isRTL ? "arabic-text" : ""}`}>
                      {t("contact.chatWhatsApp")}
                    </h3>
                    <p className="text-[#A7B6AD] text-sm">{t("contact.fastestResponse")}</p>
                  </div>
                </div>
                <p className={`text-[#C5D1C8] mb-6 leading-relaxed ${isRTL ? "arabic-text text-right" : ""}`}>
                  {t("contact.whatsAppDesc")}
                </p>
                <div className="flex flex-wrap gap-3">
                  <a
                    href="https://wa.me/9233434487450"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-2 bg-[#2FB572] hover:bg-[#38C480] text-[#05140E] px-6 py-3 rounded-xl font-semibold transition-colors ${isRTL ? "flex-row-reverse" : ""}`}
                  >
                    <MessageCircle className="w-4 h-4" />
                    {t("contact.startChat")}
                  </a>
                  <a
                    href="https://wa.me/923332101512"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-2 bg-white/[0.08] hover:bg-white/[0.14] border border-[#D4AF37]/30 text-[#F5F1E6] px-6 py-3 rounded-xl font-semibold transition-colors ${isRTL ? "flex-row-reverse" : ""}`}
                  >
                    <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
                    WhatsApp: Mulana Dr. Noor ur Rahman Hazarvi
                  </a>
                </div>
              </div>

              {/* FAQ Section */}
              <div className="glass-gold rounded-3xl p-8 border border-[var(--border)]">
                <h3 className={`font-display text-[var(--text-primary)] text-2xl font-semibold mb-6 ${isRTL ? "arabic-text" : ""}`}>
                  {t("contact.faq")}
                </h3>
                <div className="space-y-4">
                  {[
                    { q: t("contact.howToStart"), a: t("contact.howToStartAnswer") },
                    { q: t("contact.equipment"), a: t("contact.equipmentAnswer") },
                    { q: t("contact.changeTiming"), a: t("contact.changeTimingAnswer") },
                    { q: t("contact.recorded"), a: t("contact.recordedAnswer") }
                  ].map((faq, index) => (
                    <div key={index} className="border-b border-[var(--border)] last:border-0 pb-4 last:pb-0">
                      <h4 className={`text-[var(--gold-text)] font-semibold mb-1 ${isRTL ? "arabic-text" : ""}`}>
                        {faq.q}
                      </h4>
                      <p className={`text-[var(--text-muted)] text-sm leading-relaxed ${isRTL ? "arabic-text" : ""}`}>
                        {faq.a}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
