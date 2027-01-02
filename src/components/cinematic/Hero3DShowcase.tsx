"use client";

import React, { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { useMotionCapabilities } from "./useMotionCapabilities";

interface Hero3DShowcaseProps {
  children: React.ReactNode;
  className?: string;
}

const INTERACTIVE_SELECTOR = "a, button, input, select, textarea, label";

export function Hero3DShowcase({ children, className = "" }: Hero3DShowcaseProps) {
  const { reducedMotion, isCompact } = useMotionCapabilities();
  const [rot, setRot] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    baseX: number;
    baseY: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    baseX: 0,
    baseY: 0,
  });
  const orbitRef = useRef<{ y: number; raf: number | null; last: number }>({
    y: 0,
    raf: null,
    last: 0,
  });
  const [hasDragged, setHasDragged] = useState(false);

  useEffect(() => {
    if (reducedMotion || isDragging || isHovered) {
      if (orbitRef.current.raf !== null) {
        cancelAnimationFrame(orbitRef.current.raf);
        orbitRef.current.raf = null;
      }
      return;
    }

    const amplitude = isCompact ? 4 : 8;
    const step = (ts: number) => {
      if (!orbitRef.current.last) orbitRef.current.last = ts;
      const dt = Math.min(ts - orbitRef.current.last, 50);
      orbitRef.current.last = ts;
      orbitRef.current.y += dt * 0.00055;
      const gentleY = Math.sin(orbitRef.current.y) * amplitude;
      const gentleX = Math.cos(orbitRef.current.y * 0.7) * (isCompact ? 1.5 : 3);
      if (!hasDragged) {
        setRot({ x: gentleX, y: gentleY });
      }
      orbitRef.current.raf = requestAnimationFrame(step);
    };

    orbitRef.current.raf = requestAnimationFrame(step);
    return () => {
      if (orbitRef.current.raf !== null) {
        cancelAnimationFrame(orbitRef.current.raf);
        orbitRef.current.raf = null;
      }
    };
  }, [reducedMotion, isDragging, isHovered, isCompact, hasDragged]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest(INTERACTIVE_SELECTOR)) return;

    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      baseX: rot.x,
      baseY: rot.y,
    };
    setIsDragging(true);
    setHasDragged(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextY = dragRef.current.baseY + dx * 0.45;
    const nextX = Math.max(-28, Math.min(28, dragRef.current.baseX - dy * 0.25));
    setRot({ x: nextX, y: nextY });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture already released
    }
  };

  const resetView = () => {
    setHasDragged(false);
    setRot({ x: 0, y: 0 });
  };

  return (
    <div
      className={`relative flex flex-col items-center justify-center select-none ${
        reducedMotion ? "" : isDragging ? "cursor-grabbing" : "cursor-grab"
      } ${className}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        perspective: "1500px",
        touchAction: "pan-y",
      }}
    >
      {/* Ambient Emerald-Gold Depth Halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 sm:-inset-10 rounded-full blur-3xl opacity-65"
        style={{
          background:
            "radial-gradient(circle, rgba(212, 175, 55, 0.28) 0%, rgba(26, 122, 74, 0.25) 45%, transparent 72%)",
        }}
      />

      {/* Orbital 3D Gold Rings */}
      {!reducedMotion && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none hidden sm:block absolute w-[430px] h-[430px] lg:w-[465px] lg:h-[465px] rounded-full border border-[#D4AF37]/30 animate-rotate-slow"
            style={{
              transform: "rotateX(72deg) translateZ(-40px)",
              boxShadow: "0 0 28px rgba(212, 175, 55, 0.16)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none hidden sm:block absolute w-[470px] h-[470px] lg:w-[505px] lg:h-[505px] rounded-full border border-dashed border-[#F3E3AD]/25 animate-rotate-slow"
            style={{
              transform: "rotateX(68deg) rotateZ(20deg) translateZ(-65px)",
              animationDirection: "reverse",
              animationDuration: "46s",
            }}
          />
        </>
      )}

      {/* 3D Interactive Stage */}
      <div
        className="relative z-10 w-full flex justify-center will-change-transform"
        style={{
          transform: reducedMotion
            ? undefined
            : `rotateX(${rot.x.toFixed(2)}deg) rotateY(${rot.y.toFixed(2)}deg)`,
          transformStyle: reducedMotion ? undefined : "preserve-3d",
          transition: isDragging
            ? "none"
            : "transform 420ms cubic-bezier(0.16, 1, 0.3, 1)",
        }}
      >
        <div
          className="relative w-full flex justify-center"
          style={{
            transform: reducedMotion ? undefined : "translateZ(24px)",
            transformStyle: reducedMotion ? undefined : "preserve-3d",
          }}
        >
          {children}
        </div>
      </div>

      {/* Subtle Grounded Reflection Shadow */}
      <div
        aria-hidden="true"
        className="pointer-events-none mt-4 w-64 h-6 rounded-full blur-xl opacity-55"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(4, 24, 15, 0.72) 0%, transparent 72%)",
        }}
      />

      {/* Minimal Drag / Reset Hint */}
      {!reducedMotion && hasDragged && (
        <button
          type="button"
          onClick={resetView}
          className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0D4D2F]/80 hover:bg-[#0D4D2F] border border-[#D4AF37]/45 text-[#F3E3AD] text-xs font-medium backdrop-blur-md shadow-md transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset 3D view</span>
        </button>
      )}
    </div>
  );
}
