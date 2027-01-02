"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useLanguage, type Language } from "@/context/language-context";
import { Globe, Check, ChevronDown } from "lucide-react";
import { useState, useRef, useEffect } from "react";

interface LanguageOption {
  code: Language;
  nativeLabel: string;
  shortLabel: string;
  dir: "ltr" | "rtl";
  fontClass: string;
}

const LANGUAGES: LanguageOption[] = [
  { code: "en", nativeLabel: "English", shortLabel: "EN", dir: "ltr", fontClass: "" },
  { code: "ar", nativeLabel: "العربية", shortLabel: "AR", dir: "rtl", fontClass: "arabic-text" },
  { code: "ur", nativeLabel: "اردو", shortLabel: "UR", dir: "rtl", fontClass: "urdu-text" },
];

export function LanguageSwitcher() {
  const { language, setLanguage, isRTL } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentLang = LANGUAGES.find((l) => l.code === language) || LANGUAGES[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    setIsOpen(false);
  };

  return (
    <div className="relative z-[80]" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex items-center gap-1.5 px-3 h-9 rounded-full bg-[var(--menu-bg)] hover:bg-[var(--menu-hover)] border border-[var(--menu-border)] text-[var(--menu-text)] shadow-sm transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A84C]"
        aria-label="Select language"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
      >
        <Globe className="w-3.5 h-3.5 text-[#B8922E] shrink-0" />
        <span
          dir={currentLang.dir}
          className={`text-xs font-bold leading-none ${currentLang.fontClass}`}
          suppressHydrationWarning
        >
          {currentLang.nativeLabel}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--menu-muted)] transition-transform duration-200 shrink-0 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className={`absolute ${
              isRTL ? "left-0" : "right-0"
            } top-full mt-2 w-44 rounded-xl bg-[var(--menu-bg)] border-2 border-[var(--menu-border)] shadow-[0_22px_48px_-12px_rgba(0,0,0,0.45)] overflow-hidden z-[90]`}
            role="listbox"
            aria-label="Language options"
          >
            <div className="p-1.5 space-y-0.5">
              {LANGUAGES.map((lang) => {
                const isSelected = language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => handleLanguageChange(lang.code)}
                    dir={lang.dir}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm transition-colors duration-150 ${
                      isSelected
                        ? "bg-[var(--menu-active-bg)] text-[var(--menu-active-text)] font-bold"
                        : "text-[var(--menu-text)] hover:bg-[var(--menu-hover)] font-medium"
                    }`}
                    role="option"
                    aria-selected={isSelected}
                  >
                    <span className={`leading-normal ${lang.fontClass}`}>
                      {lang.nativeLabel}
                    </span>
                    {isSelected && (
                      <Check
                        className="w-4 h-4 text-[#C9A84C] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
