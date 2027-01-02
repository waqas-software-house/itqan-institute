"use client";

import { useState, useEffect, Suspense } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Mail, Lock, ArrowRight, AlertCircle, CheckCircle } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { useAuth } from "@/contexts/AuthContext";

// Floating particles for background - generated client-side to avoid hydration mismatch
interface Particle {
  id: number;
  x: number;
  y: number;
  delay: number;
  duration: number;
}

// Inner component that uses useSearchParams
function LoginForm() {
  const { t, isRTL } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, isAuthenticated, user } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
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
    email: "",
    password: "",
    rememberMe: false
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const [successMessage, setSuccessMessage] = useState("");

  // Read error/reset status from URL query params on mount (allowlisted messages only)
  useEffect(() => {
    const urlError = searchParams.get('error');
    if (urlError) {
      const errorMessages: Record<string, string> = {
        'unauthorized': 'Please log in to access this page',
        'invalid_credentials': 'Invalid email or password',
        'session_expired': 'Your session has expired. Please log in again',
        'access_denied': 'You do not have permission to access this page'
      };
      if (urlError in errorMessages) {
        setError(errorMessages[urlError]);
      }
    }

    if (searchParams.get('reset') === 'success') {
      setSuccessMessage('Your password has been updated. Please sign in with your new password.');
    }
  }, [searchParams]);

  // Redirect if already logged in - use useEffect to avoid setState during render
  useEffect(() => {
    if (isAuthenticated && user) {
      const userRole = user?.role || 'student';
      const redirectPath = searchParams.get('redirect') || `/dashboard/${userRole}`;
      router.push(redirectPath);
    }
  }, [isAuthenticated, user, router, searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    setSuccess(false);

    const result = await login(formData.email, formData.password, formData.rememberMe);

    if (result.success && result.user) {
      setSuccess(true);
      // Get the redirect path from URL or default to role-based dashboard using returned user data
      const userRole = result.user?.role || 'student';
      const redirectPath = searchParams.get('redirect') || `/dashboard/${userRole}`;
      
      setTimeout(() => {
        router.push(redirectPath);
      }, 1000);
    } else {
      setError(result.error || 'Login failed');
    }
    
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 py-10 overflow-hidden bg-[var(--background)] text-[var(--text-primary)] transition-colors duration-300">
      {/* Background Image */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/admission-hero.png"
          alt="Login"
          title="Welcome to Al-Itqan Institute for Islamic & Arabic Studies"
          fill
          sizes="100vw"
          className="object-cover opacity-10 dark:opacity-25 scale-105"
          priority
        />

        {/* Theme-aware Emerald / Ivory Wash */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#FAF7F0]/90 via-[#F1ECE1]/85 to-[#E8F2EC]/90 dark:from-[#061A12]/95 dark:via-[#0D4D2F]/85 dark:to-[#04140D]/95" />

        {/* Radial Gold Glow Effect */}
        <div
          className="absolute inset-0"
          style={{
            background: "radial-gradient(ellipse 65% 55% at center, rgba(201, 168, 76, 0.16) 0%, rgba(31, 138, 86, 0.06) 45%, transparent 72%)"
          }}
        />

        {/* Animated Islamic Geometric Overlay */}
        <div className="absolute inset-0 opacity-20">
          <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="login-hero-pattern" x="0" y="0" width="120" height="120" patternUnits="userSpaceOnUse">
                <path
                  d="M60 0L120 30L120 90L60 120L0 90L0 30Z"
                  fill="none"
                  stroke="#D4AF37"
                  strokeWidth="0.6"
                />
                <path
                  d="M60 15L105 30L105 90L60 105L15 90L15 30Z"
                  fill="none"
                  stroke="#D4AF37"
                  strokeWidth="0.4"
                />
                <circle cx="60" cy="60" r="20" fill="none" stroke="#D4AF37" strokeWidth="0.3" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#login-hero-pattern)" />
          </svg>
        </div>

        {/* Floating Particles */}
        {particles.map((particle) => (
          <motion.div
            key={particle.id}
            className="absolute w-2 h-2 rounded-full bg-[#D4AF37]/40 shadow-[0_0_12px_rgba(212,175,55,0.6)]"
            style={{
              left: `${particle.x}%`,
              top: `${particle.y}%`
            }}
            animate={{
              y: [-20, 20, -20],
              x: [-10, 10, -10],
              opacity: [0.25, 0.7, 0.25]
            }}
            transition={{
              duration: particle.duration,
              delay: particle.delay,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          />
        ))}

        {/* Subtle Edge Vignette */}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#0D4D2F]/10 dark:from-black/50 dark:to-black/70" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55 }}
        className="w-full max-w-md relative z-10"
      >
        {/* Logo */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-3 group">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full">
              <Image
                src="/logo.png"
                alt="Al-Itqan Institute"
                width={160}
                height={160}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                priority
              />
            </div>
          </Link>
          <h1 className={`font-display text-emerald-gold dark:text-gold-gradient text-3xl sm:text-4xl font-semibold mt-4 ${isRTL ? "arabic-text" : ""}`}>
            {t("login.welcomeBack") || "Welcome Back"}
          </h1>
          <p className={`text-[var(--text-secondary)] mt-2 text-sm sm:text-base ${isRTL ? "arabic-text" : ""}`}>
            {t("login.signInToContinue") || "Sign in to continue your learning journey"}
          </p>
        </div>

        {/* Login Form */}
        <div className="glass-gold rounded-3xl p-8">
          {/* Error Message */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/35 flex items-center gap-2.5 text-red-700 dark:text-red-200 text-sm"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600 dark:text-red-300" />
              <span>{error}</span>
            </motion.div>
          )}

          {/* Success Message */}
          {(success || successMessage) && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 flex items-center gap-2.5 text-emerald-800 dark:text-emerald-200 text-sm"
            >
              <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-700 dark:text-emerald-300" />
              <span>{success ? "Login successful! Redirecting..." : successMessage}</span>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Email */}
            <div>
              <label className={`block text-[var(--gold-text)] text-sm font-medium mb-2 ${isRTL ? "arabic-text" : ""}`}>
                {t("login.email") || "Email Address"}
              </label>
              <div className="relative">
                <Mail className={`absolute top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--gold)] ${isRTL ? "right-4" : "left-4"}`} />
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className={`w-full py-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--input-text)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold)]/25 transition-colors ${isRTL ? "pr-12 pl-4" : "pl-12 pr-4"}`}
                  placeholder={t("login.emailPlaceholder") || "Enter your email"}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className={`block text-[var(--gold-text)] text-sm font-medium mb-2 ${isRTL ? "arabic-text" : ""}`}>
                {t("login.password") || "Password"}
              </label>
              <div className="relative">
                <Lock className={`absolute top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--gold)] ${isRTL ? "right-4" : "left-4"}`} />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className={`w-full py-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--input-text)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold)]/25 transition-colors ${isRTL ? "pr-24 pl-4" : "pl-12 pr-12"}`}
                  placeholder={t("login.passwordPlaceholder") || "Enter your password"}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`absolute top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--gold-text)] transition-colors ${isRTL ? "left-4" : "right-4"}`}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Remember Me & Forgot Password */}
            <div className="flex items-start justify-between gap-4">
              <label className="flex items-start gap-2 cursor-pointer flex-1 min-w-0">
                <input
                  type="checkbox"
                  checked={formData.rememberMe}
                  onChange={(e) => setFormData({ ...formData, rememberMe: e.target.checked })}
                  className="mt-1 w-4 h-4 rounded border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--gold)] focus:ring-[var(--gold)] accent-[#B8922E] flex-shrink-0"
                />
                <p className="text-[var(--text-muted)] text-xs leading-relaxed">*الإتقان للدراسات الإسلامية والعربية* Al-Itqan Institute for Islamic & Arabic Studies</p>
              </label>
              <Link href="/auth/forgot-password/" className={`text-[var(--gold-text)] text-sm hover:opacity-80 hover:underline whitespace-nowrap flex-shrink-0 transition-opacity ${isRTL ? "arabic-text" : ""}`}>
                {t("login.forgotPassword") || "Forgot password?"}
              </Link>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full btn-primary cinematic-sheen justify-center py-3.5 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <div className="w-5 h-5 border-2 border-[#07140E] border-t-transparent rounded-full animate-spin" />
                  <span className={isRTL ? "arabic-text" : ""}>{t("login.signingIn") || "Signing in..."}</span>
                </>
              ) : (
                <>
                  <span className={isRTL ? "arabic-text" : ""}>{t("login.signIn") || "Sign In"}</span>
                  <ArrowRight className={`w-5 h-5 ${isRTL ? "rotate-180" : ""}`} />
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[var(--border)]"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className={`px-3 rounded-full bg-[var(--background-card)] border border-[var(--border)] text-[var(--text-muted)] ${isRTL ? "arabic-text" : ""}`}>
                {t("login.orContinueWith") || "Or continue with"}
              </span>
            </div>
          </div>

          {/* Social Login */}
          <div className="grid grid-cols-2 gap-3">
            <button className="flex items-center justify-center gap-2 px-4 py-2.5 border border-[var(--border)] bg-[var(--surface-subtle)] rounded-xl hover:bg-[var(--surface-subtle-hover)] hover:border-[var(--gold)] transition-colors text-[var(--text-primary)]">
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Google
            </button>
            <button className="flex items-center justify-center gap-2 px-4 py-2.5 border border-[var(--border)] bg-[var(--surface-subtle)] rounded-xl hover:bg-[var(--surface-subtle-hover)] hover:border-[var(--gold)] transition-colors text-[var(--text-primary)]">
              <svg className="w-5 h-5" fill="#1877F2" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
              </svg>
              Facebook
            </button>
          </div>
        </div>

        {/* Register Link */}
        <p className={`text-center text-[var(--text-secondary)] mt-6 ${isRTL ? "arabic-text" : ""}`}>
          {t("login.noAccount") || "Don't have an account?"}{" "}
          <Link href="/admission" className="text-[var(--gold-text)] font-semibold hover:opacity-80 hover:underline transition-opacity">
            {t("login.applyAdmission") || "Apply for Admission"}
          </Link>
        </p>

        {/* Back to Home */}
        <p className="text-center mt-4">
          <Link href="/" className={`text-[var(--text-muted)] text-sm hover:text-[var(--gold-text)] transition-colors ${isRTL ? "arabic-text flex-row-reverse inline-flex items-center gap-1" : ""}`}>
            {isRTL ? "" : "← "}{t("login.backToHome") || "Back to Home"}{isRTL ? " →" : ""}
          </Link>
        </p>
      </motion.div>
    </div>
  );
}

// Main page component with Suspense boundary
export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
        <div className="animate-spin w-8 h-8 border-4 border-[var(--gold)] border-t-transparent rounded-full" />
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}
