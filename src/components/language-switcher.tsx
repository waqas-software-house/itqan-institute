"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useLanguage, type Language } from "@/context/language-context";
import { getTranslation } from "@/i18n/translations";
import { Globe, Check } from "lucide-react";
import { useState, useRef, useEffect } from "react";

interface LanguageOption {
  code: Language;
  label: string;
  flag: string;
}

const languages: LanguageOption[] = [
  { code: "en", label: "EN", flag: "🇺🇸" },
  { code: "ar", label: "AR", flag: "🇸🇦" },
  { code: "ur", label: "UR", flag: "🇵🇰" },
];

export function LanguageSwitcher() {
  const { language, setLanguage, isRTL } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentLang = languages.find((l) => l.code === language) || languages[0];
  const t = (key: string) => getTranslation(language, key);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <motion.button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 px-2.5 h-9 rounded-full bg-white hover:bg-[#F3FAF6] border border-[#0D4D2F]/20 hover:border-[#C9A84C] text-[#0D4D2F] shadow-sm transition-all duration-200"
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
        aria-label="Select language"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
      >
        <Globe className="w-3.5 h-3.5 text-[#9C7A27] shrink-0" />
        <span className="text-sm leading-none" suppressHydrationWarning>{currentLang.flag}</span>
        <span className="text-xs font-bold tracking-wide text-[#0D4D2F] hidden sm:inline" suppressHydrationWarning>{currentLang.label}</span>
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className={`absolute ${isRTL ? "left-0" : "right-0"} top-full mt-2 w-40 bg-white/98 backdrop-blur-xl border border-[#C9A84C]/45 rounded-xl shadow-[0_20px_48px_-14px_rgba(13,77,47,0.38)] overflow-hidden z-50`}
            role="listbox"
            aria-label="Language options"
          >
            <div className="p-1.5">
              {languages.map((lang) => (
                <button
                  key={lang.code}
                  onClick={() => handleLanguageChange(lang.code)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors duration-150 ${
                    language === lang.code
                      ? "bg-[#0D4D2F]/10 text-[#0D4D2F] font-semibold"
                      : "text-[#28523D] hover:bg-[#0D4D2F]/5 hover:text-[#0D4D2F]"
                  }`}
                  role="option"
                  aria-selected={language === lang.code}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-base" suppressHydrationWarning>{lang.flag}</span>
                    <span className="font-medium">
                      {lang.code === "ur" ? "اردو" : t(`languages.${lang.code}`)}
                    </span>
                  </div>
                  {language === lang.code && (
                    <Check className="w-3.5 h-3.5 text-[#0D4D2F]" />
                  )}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
