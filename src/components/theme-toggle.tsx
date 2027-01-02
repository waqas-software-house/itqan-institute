"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { Moon, Sun, Leaf } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="w-9 h-9 rounded-full bg-white/90 border border-[#C9A84C]/35" />
    );
  }

  const currentTheme = theme || resolvedTheme;

  const cycleTheme = () => {
    const nextTheme = currentTheme === "green"
      ? "light"
      : currentTheme === "light"
        ? "dark"
        : "green";
    setTheme(nextTheme);
  };

  const getIcon = () => {
    switch (currentTheme) {
      case "green":
        return <Leaf className="w-4 h-4 text-[#0D4D2F]" />;
      case "light":
        return <Sun className="w-4 h-4 text-[#9C7A27]" />;
      case "dark":
        return <Moon className="w-4 h-4 text-[#0D4D2F]" />;
      default:
        return <Leaf className="w-4 h-4 text-[#0D4D2F]" />;
    }
  };

  const getLabel = () => {
    switch (currentTheme) {
      case "green":
        return "Islamic";
      case "light":
        return "Light";
      case "dark":
        return "Dark";
      default:
        return "Islamic";
    }
  };

  return (
    <motion.button
      onClick={cycleTheme}
      className="relative flex items-center justify-center w-9 h-9 rounded-full bg-white hover:bg-[#F3FAF6] border border-[#0D4D2F]/20 hover:border-[#C9A84C] shadow-sm transition-all duration-200"
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.94 }}
      title={`Theme: ${getLabel()}`}
      aria-label={`Switch theme (current: ${getLabel()})`}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={currentTheme}
          initial={{ opacity: 0, rotate: -90 }}
          animate={{ opacity: 1, rotate: 0 }}
          exit={{ opacity: 0, rotate: 90 }}
          transition={{ duration: 0.18 }}
        >
          {getIcon()}
        </motion.div>
      </AnimatePresence>
    </motion.button>
  );
}
