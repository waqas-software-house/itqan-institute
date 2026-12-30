"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { ChevronDown, Search } from "lucide-react";
import { COUNTRIES, NEUTRAL_PHONE_EXAMPLE } from "@/lib/admission/constants";

interface PhoneInputProps {
  id: string;
  countryCode: string;
  phone: string;
  onCountryCodeChange: (dialCode: string) => void;
  onPhoneChange: (phone: string) => void;
  searchPlaceholder: string;
  autoComplete?: string;
  hasError?: boolean;
}

export function PhoneInput({
  id,
  countryCode,
  phone,
  onCountryCodeChange,
  onPhoneChange,
  searchPlaceholder,
  autoComplete = "tel-national",
  hasError = false,
}: PhoneInputProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(
    () => COUNTRIES.find((c) => c.dialCode === countryCode) || COUNTRIES[0],
    [countryCode]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) => c.name.toLowerCase().includes(q) || c.dialCode.includes(q)
    );
  }, [query]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative flex gap-2" dir="ltr">
      <button
        type="button"
        aria-label="Select country code"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`shrink-0 min-h-[52px] px-3 rounded-xl border bg-[var(--background)] text-[var(--text-primary)] flex items-center gap-1.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 ${
          hasError ? "border-red-500" : "border-[var(--border)] focus:border-[var(--primary)]"
        }`}
      >
        <span className="text-base leading-none">{selected.flag}</span>
        <span>{countryCode || "+1"}</span>
        <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
      </button>

      <input
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete={autoComplete}
        value={phone}
        onChange={(e) => onPhoneChange(e.target.value)}
        placeholder={NEUTRAL_PHONE_EXAMPLE}
        className={`w-full min-h-[52px] px-4 py-3 rounded-xl border bg-[var(--background)] text-[var(--text-primary)] text-base focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 transition-colors ${
          hasError
            ? "border-red-500 focus:border-red-500"
            : "border-[var(--border)] focus:border-[var(--primary)]"
        }`}
      />

      {open && (
        <div className="absolute left-0 top-full mt-2 z-40 w-72 rounded-xl border border-[var(--border)] bg-[var(--background-card)] shadow-2xl overflow-hidden">
          <div className="p-2 border-b border-[var(--border)] bg-[var(--background)]">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full min-h-[40px] pl-9 pr-3 rounded-lg border border-[var(--border)] bg-[var(--background-card)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              />
            </div>
          </div>
          <ul className="max-h-56 overflow-y-auto divide-y divide-[var(--border-light)]">
            {filtered.map((country) => (
              <li key={country.code}>
                <button
                  type="button"
                  onClick={() => {
                    onCountryCodeChange(country.dialCode);
                    setOpen(false);
                    setQuery("");
                  }}
                  className="w-full px-3.5 py-2.5 text-sm flex items-center justify-between hover:bg-[var(--background-green)] text-[var(--text-primary)]"
                >
                  <span className="flex items-center gap-2 truncate">
                    <span>{country.flag}</span>
                    <span className="truncate">{country.name}</span>
                  </span>
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    {country.dialCode}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
