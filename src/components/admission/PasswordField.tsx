"use client";

import { useState } from "react";
import { Eye, EyeOff, Lock, Check, Circle } from "lucide-react";
import { evaluatePasswordRules } from "@/lib/admission/validation";
import type { AdmissionCopy } from "@/lib/admission/i18n";

interface PasswordFieldProps {
  password: string;
  confirmPassword: string;
  onPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  copy: AdmissionCopy;
  isRTL: boolean;
  passwordError?: string;
  confirmError?: string;
}

export function PasswordField({
  password,
  confirmPassword,
  onPasswordChange,
  onConfirmPasswordChange,
  copy,
  isRTL,
  passwordError,
  confirmError,
}: PasswordFieldProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const rules = evaluatePasswordRules(password);
  const matches = confirmPassword.length > 0 && password === confirmPassword;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="admission-password"
            className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
          >
            {copy.fields.password} <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Lock
              className={`w-5 h-5 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                isRTL ? "right-4" : "left-4"
              }`}
            />
            <input
              id="admission-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              placeholder={copy.fields.passwordPlaceholder}
              className={`w-full min-h-[52px] px-12 py-3 rounded-xl border bg-[var(--background)] text-[var(--text-primary)] text-base focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 ${
                passwordError
                  ? "border-red-500 focus:border-red-500"
                  : "border-[var(--border)] focus:border-[var(--primary)]"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? copy.fields.hidePassword : copy.fields.showPassword}
              className={`absolute top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] ${
                isRTL ? "left-3" : "right-3"
              }`}
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          {passwordError && (
            <p className="mt-1.5 text-sm text-red-600" role="alert">
              {passwordError}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="admission-confirm-password"
            className="block text-sm font-semibold text-[var(--text-primary)] mb-2"
          >
            {copy.fields.confirmPassword} <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Lock
              className={`w-5 h-5 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                isRTL ? "right-4" : "left-4"
              }`}
            />
            <input
              id="admission-confirm-password"
              name="confirmPassword"
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => onConfirmPasswordChange(e.target.value)}
              placeholder={copy.fields.confirmPasswordPlaceholder}
              className={`w-full min-h-[52px] px-12 py-3 rounded-xl border bg-[var(--background)] text-[var(--text-primary)] text-base focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 ${
                confirmError
                  ? "border-red-500 focus:border-red-500"
                  : "border-[var(--border)] focus:border-[var(--primary)]"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              aria-label={showConfirm ? copy.fields.hidePassword : copy.fields.showPassword}
              className={`absolute top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] ${
                isRTL ? "left-3" : "right-3"
              }`}
            >
              {showConfirm ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          {confirmError && (
            <p className="mt-1.5 text-sm text-red-600" role="alert">
              {confirmError}
            </p>
          )}
        </div>
      </div>

      {/* Live password checklist */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--background-green)]/60 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)] mb-2">
          {copy.passwordRules.title}
        </p>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-sm">
          {rules.map((rule) => (
            <li
              key={rule.key}
              className={`flex items-center gap-2 ${
                rule.passed ? "text-emerald-700 font-medium" : "text-[var(--text-muted)]"
              }`}
            >
              {rule.passed ? (
                <Check className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <Circle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{copy.passwordRules[rule.key]}</span>
            </li>
          ))}
          <li
            className={`flex items-center gap-2 ${
              matches ? "text-emerald-700 font-medium" : "text-[var(--text-muted)]"
            }`}
          >
            {matches ? (
              <Check className="w-4 h-4 shrink-0 text-emerald-600" />
            ) : (
              <Circle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{copy.passwordRules.match}</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
