"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { ChevronDown, Search, Check } from "lucide-react";
import { COUNTRIES, type CountryOption } from "@/lib/admission/constants";

interface CountrySelectProps {
  id: string;
  value: string;
  onChange: (country: CountryOption) => void;
  placeholder: string;
  searchPlaceholder: string;
  emptyLabel: string;
  isRTL: boolean;
  hasError?: boolean;
}

export function CountrySelect({
  id,
  value,
  onChange,
  placeholder,
  searchPlaceholder,
  emptyLabel,
  isRTL,
  hasError = false,
}: CountrySelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => COUNTRIES.find((c) => c.name === value || c.code === value) || null,
    [value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.dialCode.includes(q)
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

  useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 30);
    } else {
      setQuery("");
    }
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full min-h-[52px] px-4 py-3 rounded-xl border bg-[var(--background)] text-[var(--text-primary)] flex items-center justify-between gap-2 transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 ${
          hasError
            ? "border-red-500 focus:border-red-500"
            : "border-[var(--border)] focus:border-[var(--primary)]"
        }`}
      >
        <span className="flex items-center gap-2.5 truncate">
          {selected ? (
            <>
              <span className="text-lg leading-none">{selected.flag}</span>
              <span className="truncate font-medium">{selected.name}</span>
              <span className="text-xs text-[var(--text-muted)]" dir="ltr">
                {selected.dialCode}
              </span>
            </>
          ) : (
            <span className="text-[var(--text-muted)]">{placeholder}</span>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-[var(--text-muted)] transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          className="absolute z-40 mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--background-card)] shadow-2xl overflow-hidden"
          role="listbox"
        >
          <div className="p-2 border-b border-[var(--border)] bg-[var(--background)]">
            <div className="relative">
              <Search
                className={`w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 ${
                  isRTL ? "right-3" : "left-3"
                }`}
              />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className={`w-full min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--background-card)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] ${
                  isRTL ? "pr-9 pl-3 text-right" : "pl-9 pr-3"
                }`}
              />
            </div>
          </div>

          <ul className="max-h-60 overflow-y-auto divide-y divide-[var(--border-light)]">
            {filtered.length === 0 ? (
              <li className="px-4 py-3 text-sm text-[var(--text-muted)] text-center">
                {emptyLabel}
              </li>
            ) : (
              filtered.map((country) => {
                const isSelected = selected?.code === country.code;
                return (
                  <li key={country.code}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(country);
                        setOpen(false);
                      }}
                      className={`w-full px-4 py-3 text-sm flex items-center justify-between gap-2 transition-colors hover:bg-[var(--background-green)] ${
                        isSelected
                          ? "bg-[var(--background-green)] text-[var(--primary)] font-semibold"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <span className="text-lg leading-none">{country.flag}</span>
                        <span className="truncate">{country.name}</span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-[var(--text-muted)]" dir="ltr">
                          {country.dialCode}
                        </span>
                        {isSelected && <Check className="w-4 h-4 text-[var(--primary)]" />}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
