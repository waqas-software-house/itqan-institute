"use client";

import { useState, useEffect, Suspense } from "react";
import { motion } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Shield, Lock, Mail, AlertCircle, CheckCircle } from "lucide-react";
import Link from "next/link";
import Image from "next/image";

import { useAuth } from "@/contexts/AuthContext";

function AdminLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, logout, isAuthenticated, user } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    rememberMe: false,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [resetNotice, setResetNotice] = useState("");

  useEffect(() => {
    if (searchParams.get('reset') === 'success') {
      setResetNotice('Your password has been updated. Please sign in with your new password.');
    }
  }, [searchParams]);

  // Redirect if already logged in
  useEffect(() => {
    if (!isLoading && isAuthenticated && user) {
      if (user.role === 'admin') {
        router.push('/dashboard/admin');
      } else {
        // Non-admin users should see access denied, not be redirected to regular login
        setError(`Access denied. You are logged in as ${user.role}, but admin privileges are required.`);
      }
    }
  }, [isLoading, isAuthenticated, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    setSuccess(false);

    try {
      const result = await login(formData.email, formData.password, formData.rememberMe);

      if (!result.success || !result.user) {
        throw new Error(result.error || 'Login failed');
      }

      // Check if user is admin — sign out non-admins immediately
      if (result.user.role !== 'admin') {
        await logout();
        throw new Error('Access denied. Admin privileges required.');
      }

      setSuccess(true);
      
      // Redirect to admin dashboard
      setTimeout(() => {
        router.push('/dashboard/admin');
      }, 1000);

    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'An error occurred during login');
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value
    }));
  };

  return (
    <div className="min-h-screen relative bg-[var(--background)] text-[var(--text-primary)] islamic-mesh-light dark:islamic-mesh-dark flex items-center justify-center p-4 py-10 overflow-hidden transition-colors duration-300">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[720px] max-w-full h-[720px] rounded-full blur-3xl opacity-35"
        style={{
          background:
            "radial-gradient(circle, rgba(212, 175, 55, 0.18) 0%, rgba(31, 138, 86, 0.12) 45%, transparent 72%)",
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55 }}
        className="w-full max-w-md relative z-10"
      >
        {/* Logo and Header */}
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
            className="mx-auto mb-5 h-20 w-20 shrink-0 overflow-hidden rounded-full"
          >
            <Image
              src="/logo.png"
              alt="Al-Itqan Institute"
              width={160}
              height={160}
              className="h-full w-full object-cover"
              priority
            />
          </motion.div>
          <h1 className="text-3xl sm:text-4xl font-display font-semibold text-emerald-gold dark:text-gold-gradient mb-2">
            Admin Login
          </h1>
          <p className="text-[var(--text-secondary)] text-sm">
            *الإتقان للدراسات الإسلامية والعربية*
          </p>
        </div>

        {/* Login Form */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="glass-gold rounded-3xl p-8"
        >
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Error Message */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-2.5 p-3.5 bg-red-500/10 border border-red-500/35 text-red-700 dark:text-red-200 rounded-xl"
              >
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600 dark:text-red-300" />
                <span className="text-sm">{error}</span>
              </motion.div>
            )}

            {/* Success Message */}
            {(success || resetNotice) && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-2.5 p-3.5 bg-emerald-500/10 border border-emerald-500/35 text-emerald-800 dark:text-emerald-200 rounded-xl"
              >
                <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-700 dark:text-emerald-300" />
                <span className="text-sm">{success ? "Login successful! Redirecting..." : resetNotice}</span>
              </motion.div>
            )}

            {/* Email Field */}
            <div>
              <label className="block text-sm font-medium text-[var(--gold-text)] mb-2">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-[var(--gold)]" />
                </div>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  required
                  className="w-full pl-11 pr-3 py-3 border border-[var(--input-border)] rounded-xl bg-[var(--input-bg)] text-[var(--input-text)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/25 focus:border-[var(--gold)] transition-colors"
                  placeholder="admin@alnooracademy.com"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label className="block text-sm font-medium text-[var(--gold-text)] mb-2">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-[var(--gold)]" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  required
                  className="w-full pl-11 pr-11 py-3 border border-[var(--input-border)] rounded-xl bg-[var(--input-bg)] text-[var(--input-text)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/25 focus:border-[var(--gold)] transition-colors"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5 text-[var(--text-muted)] hover:text-[var(--gold-text)] transition-colors" />
                  ) : (
                    <Eye className="h-5 w-5 text-[var(--text-muted)] hover:text-[var(--gold-text)] transition-colors" />
                  )}
                </button>
              </div>
            </div>

            {/* Remember Me */}
            <div className="flex items-center justify-between">
              <label className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  name="rememberMe"
                  checked={formData.rememberMe}
                  onChange={handleInputChange}
                  className="w-4 h-4 text-[var(--gold)] bg-[var(--input-bg)] border-[var(--input-border)] rounded focus:ring-[var(--gold)] accent-[#B8922E]"
                />
                <span className="ml-2 text-sm text-[var(--text-secondary)]">
                  Remember me
                </span>
              </label>
              <Link
                href="/auth/forgot-password/?source=admin"
                className="text-sm text-[var(--gold-text)] hover:opacity-80 hover:underline transition-opacity"
              >
                Forgot password?
              </Link>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 px-4 btn-primary cinematic-sheen justify-center rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <div className="w-5 h-5 border-2 border-[#07140E] border-t-transparent rounded-full animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  <Shield className="w-5 h-5" />
                  Sign In
                </>
              )}
            </button>
          </form>

          {/* Back to Main Site */}
          <div className="mt-6 text-center">
            <Link
              href="/"
              className="text-sm text-[var(--text-muted)] hover:text-[var(--gold-text)] transition-colors"
            >
              ← Back to Main Site
            </Link>
          </div>
        </motion.div>

        {/* Security Notice */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="mt-6 text-center text-xs text-[var(--text-muted)]"
        >
          <p>This is a secure admin portal. Unauthorized access is prohibited.</p>
          <p className="mt-1">© 2024 *الإتقان للدراسات الإسلامية والعربية* Al-Itqan Institute for Islamic & Arabic Studies. All rights reserved.</p>
        </motion.div>
      </motion.div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
          <div className="w-8 h-8 border-4 border-[var(--gold)] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <AdminLoginContent />
    </Suspense>
  );
}
