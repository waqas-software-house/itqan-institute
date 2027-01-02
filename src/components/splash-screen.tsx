"use client";

import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import { useEffect, useState, useCallback } from "react";

interface SplashScreenProps {
  onComplete: () => void;
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  const [isVisible, setIsVisible] = useState(true);

  const handleComplete = useCallback(() => {
    setIsVisible(false);
    setTimeout(onComplete, 300);
  }, [onComplete]);

  useEffect(() => {
    const timer = setTimeout(handleComplete, 1400);
    return () => clearTimeout(timer);
  }, [handleComplete]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: "easeInOut" }}
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden cursor-pointer"
          style={{
            background: "radial-gradient(ellipse at 50% 42%, #1A7A4A 0%, #0D4D2F 58%, #072B1A 100%)"
          }}
          onClick={handleComplete}
        >
          {/* Subtle Architectural Grid */}
          <div className="absolute inset-0 islamic-mesh-dark opacity-70 pointer-events-none" />

          {/* Orbital Gold Rings */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute w-[260px] h-[260px] sm:w-[320px] sm:h-[320px] rounded-full border border-[#DFC260]/40 animate-rotate-slow"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute w-[320px] h-[320px] sm:w-[390px] sm:h-[390px] rounded-full border border-dashed border-[#F3E3AD]/25 animate-rotate-slow"
            style={{ animationDirection: "reverse", animationDuration: "44s" }}
          />

          {/* Central Pedestal */}
          <div className="relative z-10 flex flex-col items-center px-6">
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="mb-6 h-28 w-28 shrink-0 overflow-hidden rounded-full"
            >
              <Image
                src="/logo.png"
                alt="Al-Itqan Institute"
                width={224}
                height={224}
                className="h-full w-full object-cover"
                priority
              />
            </motion.div>

            <motion.h1
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.45, delay: 0.15 }}
              className="text-white text-xl md:text-2xl font-semibold text-center font-brand mb-1"
            >
              *الإتقان للدراسات الإسلامية والعربية*
            </motion.h1>

            <motion.h2
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.45, delay: 0.25 }}
              className="text-gold-gradient text-base md:text-lg font-brand text-center mb-5"
            >
              Al-Itqan Institute
            </motion.h2>

            {/* Minimal Progress Hairline */}
            <div className="w-32 h-px bg-white/20 overflow-hidden rounded-full">
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: "0%" }}
                transition={{ duration: 1.2, ease: "easeInOut" }}
                className="h-full w-full bg-gradient-to-r from-transparent via-[#DFC260] to-[#F3E3AD]"
              />
            </div>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.7 }}
              transition={{ delay: 0.6 }}
              className="mt-6 text-[#F3E3AD]/80 text-xs tracking-wide"
            >
              Click to skip
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
