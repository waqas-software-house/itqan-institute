"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        className="w-9 h-9 rounded-full bg-[var(--menu-bg)] border border-[var(--menu-border)]"
        aria-hidden="true"
      />
    );
  }

  const current = theme === "dark" || resolvedTheme === "dark" ? "dark" : "light";
  const isDark = current === "dark";

  const toggleTheme = () => {
    setTheme(isDark ? "light" : "dark");
  };

  return (
    <motion.button
      type="button"
      onClick={toggleTheme}
      className="relative flex items-center justify-center w-9 h-9 rounded-full bg-[var(--menu-bg)] hover:bg-[var(--menu-hover)] border border-[var(--menu-border)] shadow-sm transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A84C]"
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.94 }}
      title={isDark ? "Switch to Light theme" : "Switch to Dark theme"}
      aria-label={isDark ? "Switch to Light theme (current: Dark)" : "Switch to Dark theme (current: Light)"}
      aria-pressed={isDark}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={current}
          initial={{ opacity: 0, rotate: -90, scale: 0.8 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={{ opacity: 0, rotate: 90, scale: 0.8 }}
          transition={{ duration: 0.16 }}
        >
          {isDark ? (
            <Sun className="w-4 h-4 text-[#DFC260]" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4 text-[#0D3521]" aria-hidden="true" />
          )}
        </motion.div>
      </AnimatePresence>
    </motion.button>
  );
}
