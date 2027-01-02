"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { motion } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { Lock, Eye, EyeOff, Loader2, CheckCircle, AlertCircle } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { clearClientAuthState } from "@/lib/api-client";
import Link from "next/link";

const ERROR_COPY: Record<string, { en: string; ur: string }> = {
  otp_expired: {
    en: "This reset link has expired. Please request a new password reset email.",
    ur: "یہ ری سیٹ لنک ختم ہو چکا ہے۔ براہ کرم نیا لنک حاصل کریں۔",
  },
  access_denied: {
    en: "This reset link is invalid or has already been used. Please request a new link.",
    ur: "یہ ری سیٹ لنک غلط ہے یا پہلے ہی استعمال ہو چکا ہے۔ براہ کرم نیا لنک حاصل کریں۔",
  },
  exchange_failed: {
    en: "We could not verify this reset link in your browser. Please request a new link and open it directly.",
    ur: "ہم اس لنک کی تصدیق نہیں کر سکے۔ براہ کرم نیا ری سیٹ لنک حاصل کریں۔",
  },
  missing_token: {
    en: "No valid recovery token was found. Please use the link from your password reset email.",
    ur: "کوئی درست ری سیٹ ٹوکن نہیں ملا۔ براہ کرم ای میل میں دیے گئے لنک کا استعمال کریں۔",
  },
  service_unavailable: {
    en: "Password recovery is temporarily unavailable. Please try again shortly.",
    ur: "پاس ورڈ ریکوری عارضی طور پر دستیاب نہیں ہے۔ براہ کرم کچھ دیر بعد کوشش کریں۔",
  },
  invalid_link: {
    en: "Invalid or expired reset link. Please request a new password reset.",
    ur: "یہ لنک ختم ہو چکا ہے یا غلط ہے۔ براہ کرم نیا لنک حاصل کریں۔",
  },
};

function mapSafeErrorKey(raw: string | null | undefined): string {
  const value = (raw || "").trim().toLowerCase();
  if (!value) return "invalid_link";
  if (value in ERROR_COPY) return value;
  if (value.includes("expired")) return "otp_expired";
  if (value.includes("access_denied")) return "access_denied";
  if (value.includes("exchange") || value.includes("pkce") || value.includes("verifier")) {
    return "exchange_failed";
  }
  if (value.includes("missing")) return "missing_token";
  if (value.includes("service")) return "service_unavailable";
  return "invalid_link";
}

function scrubUrlTokens() {
  if (typeof window === "undefined") return;
  if (window.location.search || window.location.hash) {
    window.history.replaceState(null, "", window.location.pathname);
  }
}

async function resolveLoginDestination(userId: string): Promise<string> {
  try {
    const { data: profile } = await supabaseBrowser
      .from("admission_profiles")
      .select("role, is_active, is_approved")
      .eq("id", userId)
      .maybeSingle();

    if (profile?.role === "admin" && profile.is_active === true && profile.is_approved === true) {
      const { data: isAdmin, error: rpcError } = await supabaseBrowser.rpc("is_admission_admin");
      if (isAdmin === true || rpcError?.code === "42883" || rpcError?.code === "PGRST202") {
        return "/admin-login/?reset=success";
      }
      return "/auth/login/?reset=success";
    }

    if (profile) {
      return "/auth/login/?reset=success";
    }

    const { data: legacy } = await supabaseBrowser
      .from("users")
      .select("role, is_active")
      .eq("id", userId)
      .maybeSingle();

    if (legacy?.role === "admin" && legacy.is_active === true) {
      const { data: isAdmin, error: rpcError } = await supabaseBrowser.rpc("is_admission_admin");
      if (isAdmin === true || rpcError?.code === "42883" || rpcError?.code === "PGRST202") {
        return "/admin-login/?reset=success";
      }
    }
  } catch {
    // Default safely to the standard login page
  }

  return "/auth/login/?reset=success";
}

function ResetPasswordContent() {
  const { isRTL } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const pkceCode = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const otpType = searchParams.get("type");
  const queryError = searchParams.get("error") || searchParams.get("error_code");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [redirectTarget, setRedirectTarget] = useState("/auth/login/?reset=success");
  const [error, setError] = useState("");
  const [sessionReady, setSessionReady] = useState<boolean | null>(null);
  const [recoveryUserId, setRecoveryUserId] = useState<string | null>(null);

  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initializedRef = useRef(false);
  const resolvedValidRef = useRef(false);

  const getLocalizedError = (key: string) => {
    const entry = ERROR_COPY[key] || ERROR_COPY.invalid_link;
    return isRTL ? entry.ur : entry.en;
  };

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let active = true;

    const markInvalid = (rawKey?: string | null) => {
      if (!active || resolvedValidRef.current) return;
      scrubUrlTokens();
      setSessionReady(false);
      setRecoveryUserId(null);
      setError(getLocalizedError(mapSafeErrorKey(rawKey)));
    };

    const markValid = (userId: string) => {
      if (!active) return;
      resolvedValidRef.current = true;
      scrubUrlTokens();
      setRecoveryUserId(userId);
      setError("");
      setSessionReady(true);
    };

    // Listen for Supabase PASSWORD_RECOVERY event emitted during URL detection
    const {
      data: { subscription },
    } = supabaseBrowser.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY" && session?.user) {
        markValid(session.user.id);
      }
    });

    async function establishRecoverySession() {
      if (initializedRef.current) return;
      initializedRef.current = true;

      try {
        // 1. Check explicit errors in query string (?error=... or ?error_code=...)
        if (queryError) {
          markInvalid(queryError);
          return;
        }

        // 2. Check URL hash fragment (#error=... or #access_token=...&refresh_token=...&type=recovery)
        if (typeof window !== "undefined" && window.location.hash) {
          const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
          const hashError = hashParams.get("error_code") || hashParams.get("error");
          if (hashError) {
            markInvalid(hashError);
            return;
          }

          const hashAccessToken = hashParams.get("access_token");
          const hashRefreshToken = hashParams.get("refresh_token");
          const hashType = hashParams.get("type");

          if (hashAccessToken) {
            if (hashType && hashType !== "recovery") {
              markInvalid("invalid_link");
              return;
            }
            if (!hashRefreshToken) {
              markInvalid("invalid_link");
              return;
            }

            const { data, error: sessionError } = await supabaseBrowser.auth.setSession({
              access_token: hashAccessToken,
              refresh_token: hashRefreshToken,
            });

            if (sessionError || !data.session?.user) {
              const {
                data: { session: existingSession },
              } = await supabaseBrowser.auth.getSession();
              if (existingSession?.user) {
                markValid(existingSession.user.id);
                return;
              }
              markInvalid(sessionError?.code || sessionError?.message || "otp_expired");
              return;
            }

            markValid(data.session.user.id);
            return;
          }
        }

        // 3. Check email template OTP token_hash flow (?token_hash=...&type=recovery)
        if (tokenHash) {
          if (otpType !== "recovery") {
            markInvalid("invalid_link");
            return;
          }

          const { data, error: otpError } = await supabaseBrowser.auth.verifyOtp({
            token_hash: tokenHash,
            type: "recovery",
          });

          if (otpError || !data.session?.user) {
            const {
              data: { session: existingSession },
            } = await supabaseBrowser.auth.getSession();
            if (existingSession?.user) {
              markValid(existingSession.user.id);
              return;
            }
            markInvalid(otpError?.code || otpError?.message || "otp_expired");
            return;
          }

          markValid(data.session.user.id);
          return;
        }

        // 4. Check PKCE authorization code exchange (?code=...)
        if (pkceCode) {
          const { data, error: exchangeError } =
            await supabaseBrowser.auth.exchangeCodeForSession(pkceCode);

          if (exchangeError || !data.session?.user) {
            // Supabase's detectSessionInUrl may have already consumed this single-use PKCE code.
            const {
              data: { session: existingSession },
            } = await supabaseBrowser.auth.getSession();
            if (existingSession?.user) {
              markValid(existingSession.user.id);
              return;
            }
            markInvalid(exchangeError?.code || exchangeError?.message || "exchange_failed");
            return;
          }

          markValid(data.session.user.id);
          return;
        }

        // 5. Check existing active recovery session (e.g., already parsed by Supabase client)
        const {
          data: { session },
          error: getSessionError,
        } = await supabaseBrowser.auth.getSession();

        if (getSessionError || !session?.access_token) {
          markInvalid("missing_token");
          return;
        }

        // Validate session against Supabase Auth server so expired/revoked tokens are rejected
        const {
          data: { user },
          error: userError,
        } = await supabaseBrowser.auth.getUser();

        if (userError || !user) {
          await supabaseBrowser.auth.signOut({ scope: "local" }).catch(() => undefined);
          clearClientAuthState();
          markInvalid("otp_expired");
          return;
        }

        markValid(user.id);
      } catch {
        markInvalid("invalid_link");
      }
    }

    void establishRecoverySession();

    return () => {
      active = false;
      subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!sessionReady || !recoveryUserId) {
      setError(getLocalizedError("otp_expired"));
      setSessionReady(false);
      return;
    }

    if (password !== confirmPassword) {
      setError(isRTL ? "پاس ورڈ میچ نہیں کر رہے" : "Passwords do not match.");
      return;
    }

    if (!password.trim() || password.length < 8) {
      setError(
        isRTL
          ? "پاس ورڈ کم از کم 8 حروف کا ہونا چاہیے"
          : "Password must be at least 8 characters long."
      );
      return;
    }

    if (password.length > 128) {
      setError(
        isRTL
          ? "پاس ورڈ 128 حروف سے زیادہ نہیں ہو سکتا"
          : "Password must not exceed 128 characters."
      );
      return;
    }

    setIsLoading(true);

    try {
      // Ensure we still have a valid server-verified recovery session before updating
      const {
        data: { user: activeUser },
        error: activeUserError,
      } = await supabaseBrowser.auth.getUser();

      if (activeUserError || !activeUser) {
        setSessionReady(false);
        setRecoveryUserId(null);
        setError(getLocalizedError("otp_expired"));
        return;
      }

      // Resolve appropriate login destination (admin vs student/teacher) before sign-out
      const destination = await resolveLoginDestination(activeUser.id);

      const { error: updateError } = await supabaseBrowser.auth.updateUser({
        password,
      });

      if (updateError) {
        const msg = (updateError.message || "").toLowerCase();
        const code = (updateError.code || "").toLowerCase();
        if (code === "same_password" || msg.includes("different from the old password")) {
          setError(
            isRTL
              ? "نیا پاس ورڈ پرانے پاس ورڈ سے مختلف ہونا چاہیے۔"
              : "Your new password must be different from your previous password."
          );
        } else if (code === "weak_password" || msg.includes("weak")) {
          setError(
            isRTL
              ? "براہ کرم ایک مضبوط پاس ورڈ منتخب کریں۔"
              : "Please choose a stronger password with at least 8 characters."
          );
        } else if (code === "over_request_rate_limit" || msg.includes("rate limit")) {
          setError(
            isRTL
              ? "بہت زیادہ کوششیں کی گئیں۔ براہ کرم تھوڑی دیر بعد کوشش کریں۔"
              : "Too many attempts. Please wait a moment and try again."
          );
        } else if (
          code === "session_not_found" ||
          code === "bad_jwt" ||
          msg.includes("expired") ||
          msg.includes("not authenticated") ||
          msg.includes("session")
        ) {
          setSessionReady(false);
          setRecoveryUserId(null);
          setError(getLocalizedError("otp_expired"));
        } else {
          setError(
            isRTL
              ? "پاس ورڈ اپ ڈیٹ نہیں ہو سکا۔ براہ کرم دوبارہ کوشش کریں۔"
              : "Unable to update your password. Please try again or request a new reset link."
          );
        }
        return;
      }

      // Revoke recovery and stale sessions so the user signs in fresh with the new password
      await supabaseBrowser.auth.signOut({ scope: "global" }).catch(async () => {
        await supabaseBrowser.auth.signOut({ scope: "local" }).catch(() => undefined);
      });
      clearClientAuthState();

      setPassword("");
      setConfirmPassword("");
      setRedirectTarget(destination);
      setIsSuccess(true);

      redirectTimerRef.current = setTimeout(() => {
        router.push(destination);
      }, 2500);
    } catch {
      setError(
        isRTL
          ? "ایک خرابی پیش آئی۔ براہ کرم دوبارہ کوشش کریں۔"
          : "An unexpected error occurred. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen">
      <Navbar />

      <section className="pt-32 pb-20 min-h-[80vh] flex items-center justify-center">
        <div className="max-w-md w-full mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="bg-[var(--background-card)] rounded-2xl p-8 shadow-xl border border-[var(--border)]"
          >
            {!isSuccess ? (
              <>
                <div className="text-center mb-8">
                  <div className="w-16 h-16 bg-[var(--primary)]/10 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Lock className="w-8 h-8 text-[var(--primary)]" />
                  </div>
                  <h1
                    className={`text-2xl font-bold text-[var(--text-primary)] mb-2 ${isRTL ? "arabic-text" : ""}`}
                  >
                    {isRTL ? "نیا پاس ورڈ سیٹ کریں" : "Set New Password"}
                  </h1>
                  <p className={`text-[var(--text-secondary)] ${isRTL ? "arabic-text" : ""}`}>
                    {isRTL
                      ? "اپنا نیا پاس ورڈ درج کریں"
                      : "Create a strong new password for your account."}
                  </p>
                </div>

                {error && (
                  <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-300 flex-shrink-0 mt-0.5" />
                    <p className={`text-red-700 dark:text-red-200 text-sm ${isRTL ? "arabic-text" : ""}`}>{error}</p>
                  </div>
                )}

                {sessionReady === false ? (
                  <div className="text-center space-y-4">
                    <p className={`text-[var(--text-secondary)] ${isRTL ? "arabic-text" : ""}`}>
                      {isRTL
                        ? "نیا ری سیٹ لنک حاصل کرنے کے لیے نیچے کلک کریں۔"
                        : "Request a fresh password reset link to continue."}
                    </p>
                    <Link
                      href="/auth/forgot-password/"
                      className="inline-flex items-center justify-center w-full py-3 px-4 bg-[var(--primary)] text-white font-semibold rounded-lg hover:bg-[var(--primary)]/90 transition-colors"
                    >
                      {isRTL ? "نیا لنک حاصل کریں" : "Request New Reset Link"}
                    </Link>
                    <div className="pt-2 flex items-center justify-center gap-4 text-sm">
                      <Link
                        href="/auth/login/"
                        className="text-[var(--primary)] hover:underline"
                      >
                        {isRTL ? "لاگ ان" : "Student / Teacher Login"}
                      </Link>
                      <span className="text-[var(--text-muted)]">|</span>
                      <Link
                        href="/admin-login/"
                        className="text-[var(--primary)] hover:underline"
                      >
                        {isRTL ? "ایڈمن لاگ ان" : "Admin Login"}
                      </Link>
                    </div>
                  </div>
                ) : sessionReady ? (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label
                        className={`block text-sm font-medium text-[var(--text-primary)] mb-2 ${isRTL ? "arabic-text" : ""}`}
                      >
                        {isRTL ? "نیا پاس ورڈ" : "New Password"}
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          minLength={8}
                          maxLength={128}
                          autoComplete="new-password"
                          className="w-full px-4 py-3 pr-12 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent transition-all"
                          placeholder={isRTL ? "کم از کم 8 حروف" : "Minimum 8 characters"}
                          dir={isRTL ? "rtl" : "ltr"}
                        />
                        <button
                          type="button"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          {showPassword ? (
                            <EyeOff className="w-5 h-5" />
                          ) : (
                            <Eye className="w-5 h-5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        className={`block text-sm font-medium text-[var(--text-primary)] mb-2 ${isRTL ? "arabic-text" : ""}`}
                      >
                        {isRTL ? "پاس ورڈ کی تصدیق" : "Confirm Password"}
                      </label>
                      <div className="relative">
                        <input
                          type={showConfirmPassword ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          required
                          minLength={8}
                          maxLength={128}
                          autoComplete="new-password"
                          className="w-full px-4 py-3 pr-12 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent transition-all"
                          placeholder={
                            isRTL ? "پاس ورڈ دوبارہ درج کریں" : "Confirm new password"
                          }
                          dir={isRTL ? "rtl" : "ltr"}
                        />
                        <button
                          type="button"
                          aria-label={
                            showConfirmPassword ? "Hide confirmation password" : "Show confirmation password"
                          }
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="w-5 h-5" />
                          ) : (
                            <Eye className="w-5 h-5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-3 px-4 bg-[var(--primary)] text-white font-semibold rounded-lg hover:bg-[var(--primary)]/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          {isRTL ? "سیٹ ہو رہا ہے..." : "Updating Password..."}
                        </>
                      ) : (
                        <>
                          <Lock className="w-5 h-5" />
                          {isRTL ? "پاس ورڈ سیٹ کریں" : "Update Password"}
                        </>
                      )}
                    </button>
                  </form>
                ) : (
                  <div className="flex flex-col items-center justify-center py-8 gap-3">
                    <Loader2 className="w-8 h-8 animate-spin text-[var(--primary)]" />
                    <p className="text-sm text-[var(--text-muted)]">
                      {isRTL ? "ری سیٹ لنک کی تصدیق ہو رہی ہے..." : "Verifying recovery link..."}
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", duration: 0.5 }}
                >
                  <div className="w-16 h-16 bg-emerald-500/15 border border-emerald-500/30 rounded-full flex items-center justify-center mx-auto mb-4">
                    <CheckCircle className="w-8 h-8 text-emerald-700 dark:text-emerald-300" />
                  </div>
                </motion.div>

                <h2
                  className={`text-2xl font-bold text-[var(--text-primary)] mb-2 ${isRTL ? "arabic-text" : ""}`}
                >
                  {isRTL ? "پاس ورڈ بدل دیا گیا!" : "Password Updated!"}
                </h2>
                <p className={`text-[var(--text-secondary)] mb-6 ${isRTL ? "arabic-text" : ""}`}>
                  {isRTL
                    ? "آپ کا پاس ورڈ کامیابی سے بدل دیا گیا ہے۔ آپ کو لاگ ان صفحے پر بھیجا جا رہا ہے۔"
                    : "Your password has been updated successfully. Redirecting you to sign in..."}
                </p>

                <Link
                  href={redirectTarget}
                  className="inline-flex items-center justify-center py-2.5 px-6 bg-[var(--primary)] text-white font-semibold rounded-lg hover:bg-[var(--primary)]/90 transition-colors"
                >
                  {redirectTarget.startsWith("/admin-login")
                    ? isRTL
                      ? "ایڈمن لاگ ان پر جائیں"
                      : "Go to Admin Login"
                    : isRTL
                      ? "لاگ ان پر جائیں"
                      : "Go to Login"}
                </Link>
              </div>
            )}
          </motion.div>
        </div>
      </section>

      <Footer />
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen">
          <Navbar />
          <section className="pt-32 pb-20 min-h-[80vh] flex items-center justify-center">
            <div className="flex items-center justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-[var(--primary)]" />
            </div>
          </section>
          <Footer />
        </main>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
