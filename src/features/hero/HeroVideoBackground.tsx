"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useHeroVideoEligibility, useMotionCapabilities } from "@/features/motion";

interface HeroVideoBackgroundProps {
  paused: boolean;
  inView: boolean;
}

export function HeroVideoBackground({ paused, inView }: HeroVideoBackgroundProps) {
  const { shouldLoadVideo } = useHeroVideoEligibility();
  const { reducedMotion, isCompact } = useMotionCapabilities();
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const showVideo = shouldLoadVideo && !reducedMotion && !videoFailed;

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !showVideo) return;
    if (paused || !inView) {
      el.pause();
    } else {
      el.play().catch(() => {
        /* Autoplay may be blocked on some mobile power-saver states; poster remains visible */
      });
    }
  }, [paused, inView, showVideo]);

  const animateCamera = !reducedMotion && !isCompact && inView && !paused;

  return (
    <div className="absolute inset-0 z-0 overflow-hidden bg-[#061A12]">
      {/* Gentle camera zoom wrapper */}
      <motion.div
        className="absolute inset-0"
        initial={reducedMotion ? false : { scale: 1.0 }}
        animate={animateCamera ? { scale: 1.08 } : { scale: 1.02 }}
        transition={
          animateCamera
            ? { duration: 18, repeat: Infinity, repeatType: "reverse", ease: "easeInOut" }
            : { duration: 0.6 }
        }
      >
        {/* Instant Still Poster Image (stays active for reduced motion, slow connections, or pause fallback) */}
        <Image
          src="/media/hero-poster.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className={`object-cover transition-opacity duration-700 ${
            showVideo && videoReady ? "opacity-0" : "opacity-55"
          }`}
        />

        {/* Compressed Muted Looping Video (WebM + Fast-Start MP4) */}
        {showVideo && (
          <video
            ref={videoRef}
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
            poster="/media/hero-poster.jpg"
            onCanPlay={() => setVideoReady(true)}
            onError={() => setVideoFailed(true)}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${
              videoReady ? "opacity-50" : "opacity-0"
            }`}
          >
            <source src="/media/hero-loop.webm" type="video/webm" />
            <source src="/media/hero-loop.mp4" type="video/mp4" />
          </video>
        )}
      </motion.div>

      {/* Deep Emerald-Gold Atmospheric Scrim for crisp >= 4.5:1 text readability */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(6, 26, 18, 0.85) 0%, rgba(10, 56, 35, 0.72) 48%, rgba(6, 26, 18, 0.95) 100%)",
        }}
      />

      {/* Warm Golden Horizon Glow */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 60% 45% at 50% 42%, rgba(201, 168, 76, 0.22) 0%, rgba(20, 105, 65, 0.14) 45%, transparent 75%)",
        }}
      />

      {/* Subtle Islamic Geometric Mesh */}
      <div className="absolute inset-0 islamic-mesh-dark opacity-45 pointer-events-none" />
    </div>
  );
}
