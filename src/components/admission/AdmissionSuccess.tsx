"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Copy, Check, Clock, Mail, Phone, MessageCircle, ArrowRight } from "lucide-react";
import { INSTITUTE_CONTACT } from "@/lib/admission/constants";
import type { AdmissionCopy } from "@/lib/admission/i18n";
import type { SubmittedApplication } from "./types";

interface AdmissionSuccessProps {
  application: SubmittedApplication;
  copy: AdmissionCopy;
  isRTL: boolean;
}

export function AdmissionSuccess({ application, copy, isRTL }: AdmissionSuccessProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(application.applicationNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be blocked in some contexts
    }
  };

  return (
    <div
      dir={isRTL ? "rtl" : "ltr"}
      className="bg-[var(--background-card)] rounded-3xl p-6 sm:p-10 shadow-xl border border-[var(--border)] text-center space-y-6"
    >
      <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
        <CheckCircle2 className="w-11 h-11" />
      </div>

      <div className="space-y-2">
        <span className="inline-block px-4 py-1.5 rounded-full bg-[var(--gold)]/15 border border-[var(--gold)]/40 text-[var(--gold-dark)] text-xs font-bold uppercase tracking-wider">
          {copy.success.statusBadge}
        </span>
        <h2 className="text-2xl sm:text-3xl font-bold font-display text-[var(--text-primary)]">
          {copy.success.title}
        </h2>
        <p className="text-[var(--text-secondary)] text-sm sm:text-base max-w-xl mx-auto">
          {copy.success.subtitle}
        </p>
      </div>

      {/* Application Number Card */}
      <div className="max-w-md mx-auto rounded-2xl border-2 border-[var(--gold)]/50 bg-[var(--background-green)] p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1">
          {copy.success.appNumberLabel}
        </p>
        <div className="flex items-center justify-center gap-3 flex-wrap">
          <span
            className="text-2xl sm:text-3xl font-mono font-bold text-[var(--primary-dark)] tracking-wide"
            dir="ltr"
          >
            {application.applicationNumber}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--primary)] text-white text-xs font-semibold hover:bg-[var(--primary-dark)] transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? copy.success.copied : copy.success.copyNumber}
          </button>
        </div>
        <p className="text-xs text-[var(--text-muted)] mt-2" dir="ltr">
          {application.email}
        </p>
      </div>

      {/* Reply Time Callout */}
      <div className="max-w-xl mx-auto rounded-xl bg-[var(--gold-light)]/70 border border-[var(--gold)]/40 px-4 py-3 flex items-center justify-center gap-2.5 text-sm font-semibold text-[var(--primary-dark)]">
        <Clock className="w-4 h-4 text-[var(--gold-dark)] shrink-0" />
        <span>{copy.success.replyTime}</span>
      </div>

      {/* Next Steps */}
      <div className={`max-w-xl mx-auto rounded-2xl bg-[var(--background)] border border-[var(--border)] p-5 sm:p-6 ${isRTL ? "text-right" : "text-left"}`}>
        <h3 className="text-base font-bold text-[var(--text-primary)] mb-3">
          {copy.success.nextStepsTitle}
        </h3>
        <ol className="space-y-2.5 text-sm text-[var(--text-secondary)]">
          {[copy.success.step1, copy.success.step2, copy.success.step3, copy.success.step4].map(
            (text, idx) => (
              <li key={idx} className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[var(--primary)] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span>{text}</span>
              </li>
            )
          )}
        </ol>
      </div>

      {/* Contact Details */}
      <div className="max-w-xl mx-auto rounded-2xl bg-[var(--background)] border border-[var(--border)] p-5">
        <h3 className="text-sm font-bold text-[var(--text-primary)] mb-3">
          {copy.success.contactTitle}
        </h3>
        <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
          <a
            href={`mailto:${INSTITUTE_CONTACT.email}`}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--border)] hover:border-[var(--primary)] text-[var(--text-primary)] transition-colors"
            dir="ltr"
          >
            <Mail className="w-4 h-4 text-[var(--primary)]" />
            {INSTITUTE_CONTACT.email}
          </a>
          <a
            href={`tel:${INSTITUTE_CONTACT.phone.replace(/\s+/g, "")}`}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--border)] hover:border-[var(--primary)] text-[var(--text-primary)] transition-colors"
            dir="ltr"
          >
            <Phone className="w-4 h-4 text-[var(--primary)]" />
            {INSTITUTE_CONTACT.phone}
          </a>
          <a
            href={INSTITUTE_CONTACT.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp
          </a>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <Link
          href="/auth/login"
          className="w-full sm:w-auto min-h-[50px] px-7 py-3 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white font-semibold inline-flex items-center justify-center gap-2 transition-colors"
        >
          {copy.actions.goToLogin}
          <ArrowRight className={`w-4 h-4 ${isRTL ? "rotate-180" : ""}`} />
        </Link>
        <Link
          href="/"
          className="w-full sm:w-auto min-h-[50px] px-7 py-3 rounded-xl border border-[var(--border)] hover:border-[var(--primary)] text-[var(--text-primary)] font-semibold inline-flex items-center justify-center transition-colors"
        >
          {copy.actions.backHome}
        </Link>
      </div>
    </div>
  );
}
