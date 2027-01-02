"use client";

import { useState, Suspense } from "react";
import { motion } from "framer-motion";
import { useSearchParams } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { Mail, ArrowLeft, CheckCircle, Loader2 } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import Link from "next/link";

function ForgotPasswordContent() {
  const { isRTL } = useTranslation();
  const searchParams = useSearchParams();
  const isAdminSource = searchParams.get("source") === "admin";
  const backToLoginHref = isAdminSource ? "/admin-login/" : "/auth/login/";

  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/forgot-password/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        setIsSuccess(true);
      } else {
        setError(data.error || "Failed to send reset email.");
      }
    } catch {
      setError("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[var(--background)] text-[var(--text-primary)] relative overflow-x-clip">
      <Navbar />

      <section className="relative pt-32 pb-20 min-h-[82vh] flex items-center justify-center islamic-mesh-light dark:islamic-mesh-dark transition-colors duration-300">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] max-w-full h-[460px] rounded-full blur-3xl opacity-30"
          style={{
            background: "radial-gradient(circle, rgba(212, 175, 55, 0.22) 0%, transparent 70%)",
          }}
        />

        <div className="relative z-10 max-w-md w-full mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="glass-gold rounded-3xl p-8 sm:p-9"
          >
            {!isSuccess ? (
              <>
                <div className="text-center mb-8">
                  <div className="w-16 h-16 bg-[var(--gold-soft)] border border-[var(--border)] rounded-full flex items-center justify-center mx-auto mb-5 shadow-gold-glow">
                    <Mail className="w-8 h-8 text-[var(--gold-text)]" />
                  </div>
                  <h1 className={`text-3xl font-display font-semibold text-emerald-gold dark:text-gold-gradient mb-2 ${isRTL ? "arabic-text" : ""}`}>
                    {isRTL ? "پاس ورڈ بھول گئے؟" : "Forgot Password?"}
                  </h1>
                  <p className={`text-[var(--text-secondary)] text-sm leading-relaxed ${isRTL ? "arabic-text" : ""}`}>
                    {isRTL
                      ? "اپنا ای میل ایڈریس درج کریں اور ہم آپ کو پاس ورڈ ری سیٹ کرنے کا لنک بھیجیں گے۔"
                      : "Enter your email address and we'll send you a link to reset your password."}
                  </p>
                </div>

                {error && (
                  <div className="mb-5 p-3.5 bg-red-500/10 border border-red-500/35 rounded-xl">
                    <p className="text-red-700 dark:text-red-200 text-sm text-center">{error}</p>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label className={`block text-sm font-medium text-[var(--gold-text)] mb-2 ${isRTL ? "arabic-text" : ""}`}>
                      {isRTL ? "ای میل ایڈریس" : "Email Address"}
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoComplete="email"
                      className="w-full px-4 py-3 rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--input-text)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/25 focus:border-[var(--gold)] transition-all"
                      placeholder={isRTL ? "اپنا ای میل درج کریں" : "Enter your email"}
                      dir={isRTL ? "rtl" : "ltr"}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3.5 px-4 btn-primary cinematic-sheen justify-center rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        {isRTL ? "بھیجا جا رہا ہے..." : "Sending..."}
                      </>
                    ) : (
                      <>
                        <Mail className="w-5 h-5" />
                        {isRTL ? "ری سیٹ لنک بھیجیں" : "Send Reset Link"}
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-6 text-center">
                  <Link
                    href={backToLoginHref}
                    className={`inline-flex items-center gap-2 text-[var(--gold-text)] hover:opacity-80 transition-opacity text-sm ${isRTL ? "arabic-text flex-row-reverse" : ""}`}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    {isAdminSource
                      ? isRTL
                        ? "ایڈمن لاگ ان پر واپس جائیں"
                        : "Back to Admin Login"
                      : isRTL
                        ? "لاگ ان پر واپس جائیں"
                        : "Back to Login"}
                  </Link>
                </div>
              </>
            ) : (
              <div className="text-center">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", duration: 0.5 }}
                >
                  <div className="w-16 h-16 bg-emerald-500/15 border border-emerald-500/35 rounded-full flex items-center justify-center mx-auto mb-5">
                    <CheckCircle className="w-8 h-8 text-emerald-700 dark:text-emerald-300" />
                  </div>
                </motion.div>

                <h2 className={`text-3xl font-display font-semibold text-emerald-gold dark:text-gold-gradient mb-2 ${isRTL ? "arabic-text" : ""}`}>
                  {isRTL ? "درخواست موصول ہوئی!" : "Check Your Email"}
                </h2>
                <p className={`text-[var(--text-secondary)] mb-6 text-sm leading-relaxed ${isRTL ? "arabic-text" : ""}`}>
                  {isRTL
                    ? "اگر اس ای میل کے ساتھ کوئی اکاؤنٹ موجود ہے تو ہم نے پاس ورڈ ری سیٹ کرنے کا لنک بھیج دیا ہے۔ براہ کرم اپنا انباکس اور اسپام فولڈر چیک کریں۔"
                    : "If an account exists for that email address, we've sent a password reset link. Please check your inbox and spam folder."}
                </p>

                <div className="space-y-3">
                  <p className={`text-sm text-[var(--text-muted)] ${isRTL ? "arabic-text" : ""}`}>
                    {isRTL ? "ای میل نہیں ملا؟" : "Didn't receive the email?"}
                  </p>
                  <button
                    onClick={() => {
                      setIsSuccess(false);
                      setEmail("");
                    }}
                    className={`text-[var(--gold-text)] hover:opacity-80 underline underline-offset-4 transition-opacity text-sm ${isRTL ? "arabic-text" : ""}`}
                  >
                    {isRTL ? "دوبارہ کوشش کریں" : "Try again"}
                  </button>
                </div>

                <div className="mt-6 pt-6 border-t border-[var(--border)]">
                  <Link
                    href={backToLoginHref}
                    className={`inline-flex items-center gap-2 text-[var(--gold-text)] hover:opacity-80 transition-opacity text-sm ${isRTL ? "arabic-text flex-row-reverse" : ""}`}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    {isAdminSource
                      ? isRTL
                        ? "ایڈمن لاگ ان پر واپس جائیں"
                        : "Back to Admin Login"
                      : isRTL
                        ? "لاگ ان پر واپس جائیں"
                        : "Back to Login"}
                  </Link>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      </section>

      <Footer />
    </main>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[var(--background)]">
          <Navbar />
          <section className="pt-32 pb-20 min-h-[82vh] flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-[var(--gold)]" />
          </section>
          <Footer />
        </main>
      }
    >
      <ForgotPasswordContent />
    </Suspense>
  );
}
